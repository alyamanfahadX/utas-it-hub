-- Run this BEFORE publishing the site version that uses it. It only adds things, so the version already online
-- keeps working. When the new version is online, run 20261228010000_close_old_access.sql.

-- 1) Quiz answers. They used to travel with the questions, so anyone could read them before handing in an exam.
--    Now the questions come alone, and the site asks for the answers when they are due.

-- Options like "all of the above" only make sense in the written order, and an explanation can point at an option
-- by its letter. This tells the site not to mix such options, without showing it the explanation.
create or replace function public.keeps_order(p_options text[], p_explanation text)
returns boolean language sql immutable set search_path = '' as $$
  select array_to_string(p_options, E'\n') ~* '\y(above|below|both|neither|[A-F] (and|or|&) [A-F])\y|سبق|أعلاه|كلاهما|كليهما|جميع الخيارات'
      or coalesce(p_explanation, '') ~* '\y(option|choice|answer)s? \(?[A-F]\y|الخيار|الإجابة [أ-د](?![ء-ي])';
$$;
grant execute on function public.keeps_order(text[], text) to authenticated;
alter table public.quiz_questions
  add column if not exists fixed_order boolean generated always as (public.keeps_order(options, explanation)) stored;

-- Practice shows each answer on the spot, and there are no student accounts, so whoever asks for the answers gets them.
create or replace function public.quiz_answers(p_quiz uuid)
returns table (id uuid, "position" int, question text, options text[], correct_index int, explanation text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.position, a.question, a.options, a.correct_index, a.explanation
  from public.quiz_questions a join public.quizzes z on z.id = a.quiz_id
  where a.quiz_id = p_quiz and (z.status = 'approved' or (select public.is_team_member()))
  order by a.position;
$$;
revoke execute on function public.quiz_answers(uuid) from public;
grant execute on function public.quiz_answers(uuid) to anon, authenticated;

-- Saving a quiz reads the answers it replaces, which the team's own role will no longer be allowed to do.
-- The function checks for a team member before anything else.
alter function public.save_quiz(uuid, text, text, text, jsonb) security definer;

-- 2) Files waiting for review go to a private bucket: inbox/ holds what students send, ai-temp/ what the team
--    uploads for the quiz writer. A file is copied to the public bucket when it is approved.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select 'submissions', 'submissions', false, file_size_limit, allowed_mime_types from storage.buckets where id = 'resources'
on conflict (id) do nothing;

create policy "team manages submissions" on storage.objects
  for all to authenticated
  using (bucket_id = 'submissions' and public.is_team_member())
  with check (bucket_id = 'submissions' and public.is_team_member());

-- A student's file is announced first, and only an announced file can be uploaded. So every file has a row the team
-- can see, and nobody can fill the storage behind their back. An announcement is good for two hours.
create or replace function public.submit_resource(
  p_course text, p_kind public.resource_kind, p_title text, p_description text, p_ext text,
  p_file_name text, p_file_size bigint, p_mime text, p_name text, p_email text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  v_path text;
begin
  if p_ext is null or p_ext !~ '^[a-z0-9]{1,5}$' then
    raise exception 'bad file extension' using errcode = '22023';
  end if;
  delete from public.resources r
  where r.status = 'pending' and r.file_path like 'inbox/%' and r.created_at < now() - interval '2 hours'
    and not exists (select 1 from storage.objects o where o.bucket_id = 'submissions' and o.name = r.file_path);
  if (select count(*) from public.resources where status = 'pending') >= 200 then
    raise exception 'the review queue is full' using errcode = '54000';
  end if;
  v_path := 'inbox/' || gen_random_uuid() || '.' || p_ext;
  insert into public.resources (course_code, kind, title, description, file_path, file_name, file_size, mime_type,
                                status, submitted_by_name, submitted_by_email)
  values (p_course, p_kind, p_title, p_description, v_path, p_file_name, p_file_size, p_mime, 'pending', p_name, p_email);
  return v_path;
end;
$$;
revoke execute on function public.submit_resource(text, public.resource_kind, text, text, text, text, bigint, text, text, text) from public;
grant execute on function public.submit_resource(text, public.resource_kind, text, text, text, text, bigint, text, text, text) to anon, authenticated;

create or replace function public.submission_is_open(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.resources
                 where file_path = p_path and status = 'pending' and created_at > now() - interval '2 hours');
$$;
revoke execute on function public.submission_is_open(text) from public;
grant execute on function public.submission_is_open(text) to anon, authenticated;
create policy "students upload announced files" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'submissions' and public.submission_is_open(name));

-- The queue leaves out an announcement whose file has not arrived.
create or replace function public.pending_resources()
returns table (
  id uuid, course_code text, kind public.resource_kind, title text, file_path text,
  submitted_by_name text, submitted_by_email text
)
language sql stable security definer set search_path = '' as $$
  select r.id, r.course_code, r.kind, r.title, r.file_path,
         r.submitted_by_name, r.submitted_by_email
  from public.resources r
  where (select public.is_team_member()) and r.status = 'pending'
    and (r.file_path not like 'inbox/%'
         or exists (select 1 from storage.objects o where o.bucket_id = 'submissions' and o.name = r.file_path))
  order by r.created_at, r.id;
$$;

-- Private files nobody needs any more, for the dashboard to clear: a review or a quiz whose clean-up did not go through.
create or replace function public.leftover_submissions()
returns setof text language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where (select public.is_team_member()) and o.bucket_id = 'submissions' and o.created_at < now() - interval '1 day'
    and not exists (select 1 from public.resources r where r.file_path = o.name and r.status = 'pending')
  limit 100;
$$;
revoke execute on function public.leftover_submissions() from public, anon;
grant execute on function public.leftover_submissions() to authenticated;

-- 3) Usage counts. "Once per device per day" was only kept by the browser, so one script could push any number up.
--    Now the database keeps it too, and limits how many new visitors one internet address can bring in a day.
--    To do that it notes what was counted and from which address, scrambled with a key that is new every day.
--    Notes and key are deleted when the next day starts, so they can never be traced back.
alter table public.usage_visitors add column if not exists events int not null default 0;
create table public.usage_keys (day date primary key, key uuid not null default gen_random_uuid());
create table public.usage_seen (day date not null, what text not null, primary key (day, what));
create table public.usage_sources (day date not null, source text not null, visitors int not null default 1, primary key (day, source));
alter table public.usage_keys enable row level security;
alter table public.usage_seen enable row level security;
alter table public.usage_sources enable row level security;
revoke all on public.usage_keys, public.usage_seen, public.usage_sources from public, anon, authenticated;

create or replace function public.usage_scramble(p_day date, p_value text)
returns text language plpgsql security definer set search_path = '' as $$
begin
  insert into public.usage_keys (day) values (p_day) on conflict do nothing;
  return (select encode(sha256(convert_to(k.key || ' ' || p_value, 'UTF8')), 'hex') from public.usage_keys k where k.day = p_day);
end;
$$;

-- True when this browser counts today. The limit per address is high because a whole campus can share one address.
create or replace function public.count_visitor(p_visitor uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Muscat')::date;
  headers json := nullif(current_setting('request.headers', true), '')::json;
  address text := coalesce(headers ->> 'cf-connecting-ip', split_part(headers ->> 'x-forwarded-for', ',', 1));
begin
  if p_visitor is null or public.is_team_member() then return false; end if;
  if exists (select 1 from public.usage_visitors where day = today and visitor = p_visitor) then return true; end if;
  delete from public.usage_keys where day < today;
  delete from public.usage_seen where day < today;
  delete from public.usage_sources where day < today;
  if (select count(*) from public.usage_visitors where day = today) >= 20000 then return false; end if;
  insert into public.usage_visitors (day, visitor) values (today, p_visitor) on conflict do nothing;
  if not found or address is null then return true; end if;
  insert into public.usage_sources as s (day, source) values (today, public.usage_scramble(today, address))
  on conflict (day, source) do update set visitors = s.visitors + 1 where s.visitors < 300;
  if found then return true; end if;
  delete from public.usage_visitors where day = today and visitor = p_visitor;
  return false;
end;
$$;
revoke execute on function public.usage_scramble(date, text) from public, anon, authenticated;
revoke execute on function public.count_visitor(uuid) from public, anon, authenticated;

create or replace function public.track_visit(p_visitor uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.count_visitor(p_visitor);
end;
$$;

create or replace function public.track_usage(p_event text, p_item text, p_visitor uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Muscat')::date;
  known boolean;
begin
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
  if known is not true or not public.count_visitor(p_visitor) then return; end if;
  insert into public.usage_seen (day, what) values (today, public.usage_scramble(today, concat_ws(' ', p_visitor, p_event, p_item)))
  on conflict do nothing;
  if not found then return; end if;
  update public.usage_visitors set events = events + 1 where day = today and visitor = p_visitor and events < 200;
  if not found then return; end if;
  insert into public.usage_counts as c (day, event, item) values (today, p_event, p_item)
  on conflict (day, event, item) do update set count = c.count + 1;
end;
$$;
revoke execute on function public.track_usage(text, text, uuid) from public;
grant execute on function public.track_usage(text, text, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
