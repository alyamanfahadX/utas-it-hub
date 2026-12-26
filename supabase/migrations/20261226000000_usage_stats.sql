-- Anonymous usage counts for the team dashboard: visitors, and how often each course, file and quiz is used.
-- There are no names, emails or addresses here. Counts are totals per day, so what one visitor opened is not stored.

-- One row per browser per day. The id is random and made by the browser, only to tell visitors apart.
create table public.usage_visitors (
  day date not null,
  visitor uuid not null,
  primary key (day, visitor)
);

-- item is a course code for course_open, otherwise the id of the file or quiz.
create table public.usage_counts (
  day date not null,
  event text not null check (event in ('course_open', 'file_open', 'file_download', 'quiz_start', 'quiz_finish')),
  item text not null,
  count int not null default 1,
  primary key (day, event, item)
);

alter table public.usage_visitors enable row level security;
alter table public.usage_counts enable row level security;
create policy "team reads visitors" on public.usage_visitors
  for select to authenticated using ((select public.is_team_member()));
create policy "team reads counts" on public.usage_counts
  for select to authenticated using ((select public.is_team_member()));
revoke all on public.usage_visitors, public.usage_counts from anon, authenticated;
grant select on public.usage_visitors, public.usage_counts to authenticated;

-- Counting goes through these two functions only. They ignore signed-in team members and anything that is not
-- published, and stop at a daily limit so nobody can fill the database.
create or replace function public.track_visit(p_visitor uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Muscat')::date;
begin
  if p_visitor is null or public.is_team_member() then return; end if;
  if (select count(*) from public.usage_visitors where day = today) >= 20000 then return; end if;
  insert into public.usage_visitors (day, visitor) values (today, p_visitor) on conflict do nothing;
end;
$$;

create or replace function public.track_usage(p_event text, p_item text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Muscat')::date;
  known boolean;
begin
  if public.is_team_member() then return; end if;
  if p_event in ('file_open', 'file_download') then
    known := exists (select 1 from public.resources where id = p_item::uuid and status = 'approved');
  elsif p_event in ('quiz_start', 'quiz_finish') then
    known := exists (select 1 from public.quizzes where id = p_item::uuid and status = 'approved');
  elsif p_event = 'course_open' then
    -- The course list lives in the site's code, so check the shape and limit how many codes a day can hold.
    known := p_item ~ '^[A-Z]{4}[0-9]{4}$' and (
      exists (select 1 from public.usage_counts where day = today and event = p_event and item = p_item)
      or (select count(*) from public.usage_counts where day = today and event = p_event) < 500);
  end if;
  if known is not true then return; end if;
  insert into public.usage_counts as c (day, event, item) values (today, p_event, p_item)
  on conflict (day, event, item) do update set count = c.count + 1;
end;
$$;

revoke execute on function public.track_visit(uuid) from public;
revoke execute on function public.track_usage(text, text) from public;
grant execute on function public.track_visit(uuid) to anon, authenticated;
grant execute on function public.track_usage(text, text) to anon, authenticated;

-- Everything the Statistics tab shows, in one call. p_days counts back from today; null means since counting began.
create or replace function public.usage_stats(p_days int default null)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Muscat')::date;
  began date;
  start date;
  step text;
  result jsonb;
begin
  if not public.is_team_member() then
    raise exception 'only team members can see statistics' using errcode = '42501';
  end if;
  select least((select min(day) from public.usage_visitors), (select min(day) from public.usage_counts)) into began;
  start := case when p_days is null then coalesce(began, today) else today - greatest(p_days, 1) + 1 end;
  step := case when today - start < 31 then 'day' when today - start < 184 then 'week' else 'month' end;

  with buckets as (
    -- Weeks are counted back from today, so the newest column is always a full week.
    select greatest(b, start) as first,
           least(case step when 'day' then b when 'week' then b + 6 else (b + interval '1 month')::date - 1 end, today) as last
    from (
      select today - n * (case step when 'day' then 1 else 7 end) - (case step when 'day' then 0 else 6 end) as b
      from generate_series(0, (today - start) / (case step when 'day' then 1 else 7 end)) n where step <> 'month'
      union all
      select m::date from generate_series(date_trunc('month', start::timestamp), today::timestamp, interval '1 month') m where step = 'month'
    ) x
  ), counts as (
    select day, event, item, count from public.usage_counts where day between start and today
  ), per_item as (
    select event, item, sum(count)::int as n from counts group by event, item
  )
  select jsonb_build_object(
    'since', began,
    'totals', jsonb_build_object(
      'visitors', (select count(distinct visitor) from public.usage_visitors where day between start and today),
      'opens', (select coalesce(sum(n), 0) from per_item where event = 'file_open'),
      'downloads', (select coalesce(sum(n), 0) from per_item where event = 'file_download'),
      'quizzes', (select coalesce(sum(n), 0) from per_item where event = 'quiz_start')),
    'series', (
      select jsonb_agg(jsonb_build_object('first', b.first, 'last', b.last,
        'visitors', (select count(distinct v.visitor) from public.usage_visitors v where v.day between b.first and b.last),
        'opens', c.opens, 'downloads', c.downloads, 'quizzes', c.quizzes) order by b.first)
      from buckets b cross join lateral (
        select coalesce(sum(count) filter (where event = 'file_open'), 0) as opens,
               coalesce(sum(count) filter (where event = 'file_download'), 0) as downloads,
               coalesce(sum(count) filter (where event = 'quiz_start'), 0) as quizzes
        from counts where day between b.first and b.last) c),
    'files', (
      select coalesce(jsonb_agg(to_jsonb(f) order by f.opens + f.downloads desc, f.title), '[]') from (
        select r.id, r.title, r.course_code,
               coalesce(sum(p.n) filter (where p.event = 'file_open'), 0) as opens,
               coalesce(sum(p.n) filter (where p.event = 'file_download'), 0) as downloads
        from per_item p join public.resources r on r.id::text = p.item
        where p.event in ('file_open', 'file_download') group by r.id) f),
    'quizzes', (
      select coalesce(jsonb_agg(to_jsonb(z) order by z.starts desc, z.title), '[]') from (
        select q.id, q.title, q.course_code,
               coalesce(sum(p.n) filter (where p.event = 'quiz_start'), 0) as starts,
               coalesce(sum(p.n) filter (where p.event = 'quiz_finish'), 0) as finishes
        from per_item p join public.quizzes q on q.id::text = p.item
        where p.event in ('quiz_start', 'quiz_finish') group by q.id) z),
    'courses', (
      select coalesce(jsonb_agg(jsonb_build_object('code', p.item, 'visits', p.n, 'empty',
          not exists (select 1 from public.resources r where r.course_code = p.item and r.status = 'approved')
          and not exists (select 1 from public.quizzes q where q.course_code = p.item and q.status = 'approved'))
        order by p.n desc, p.item), '[]')
      from per_item p where p.event = 'course_open')
  ) into result;
  return result;
end;
$$;
revoke execute on function public.usage_stats(int) from public, anon;
grant execute on function public.usage_stats(int) to authenticated;
