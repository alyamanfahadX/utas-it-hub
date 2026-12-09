-- New Supabase projects no longer expose public tables to the API roles by default.
-- Row level security policies still decide which rows each role can see or change.
grant usage on schema public to anon, authenticated;
grant select, insert on public.resources to anon;
grant select, insert, update, delete on public.resources to authenticated;
grant select on public.team_members to authenticated;
grant usage on type public.resource_kind, public.resource_status to anon, authenticated;
grant execute on function public.is_team_member() to anon, authenticated;

-- Make sure the storage bucket exists (safe to run again).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resources', 'resources', true, 52428800, array['application/pdf'])
on conflict (id) do nothing;
