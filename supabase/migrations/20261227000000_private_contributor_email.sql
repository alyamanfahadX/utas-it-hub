-- RLS limits rows. Column grants keep contact details out of published rows.
revoke select on public.resources, public.quizzes from public, anon, authenticated;
grant select (id, course_code, kind, title, description, file_path, file_size, file_name,
              mime_type, status, submitted_by_name, created_at, position)
  on public.resources to anon, authenticated;
grant select (id, course_code, title, description, status, created_at)
  on public.quizzes to anon, authenticated;

-- Reviewers need the contact address only while a contribution is pending.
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
  order by r.created_at, r.id;
$$;
revoke execute on function public.pending_resources() from public, anon;
grant execute on function public.pending_resources() to authenticated;
