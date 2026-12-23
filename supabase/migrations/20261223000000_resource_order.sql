-- Let the team choose the order of files inside a course section (slides, summaries, questions).
-- Files nobody has ordered yet keep position null and show first, newest on top, as before.
alter table public.resources add column if not exists position int;
create index if not exists resources_order_idx on public.resources (course_code, kind, position) where status = 'approved';

-- Save a new order for one section in a single transaction: p_ids lists the files top to bottom.
create or replace function public.reorder_resources(p_ids uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_team_member() then
    raise exception 'only team members can reorder files' using errcode = '42501';
  end if;
  update public.resources r set position = x.ord
  from unnest(p_ids) with ordinality as x(id, ord)
  where r.id = x.id;
end;
$$;
revoke execute on function public.reorder_resources(uuid[]) from public, anon;
grant execute on function public.reorder_resources(uuid[]) to authenticated;
