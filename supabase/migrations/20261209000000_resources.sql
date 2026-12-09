-- UTAS IT Hub: files (slides, summaries, questions), team members, review flow.

create type public.resource_kind as enum ('slides', 'summary', 'questions');
create type public.resource_status as enum ('pending', 'approved', 'rejected');

-- People who can upload, review and approve. Add a row after creating the user in Auth.
create table public.team_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  course_code text not null check (course_code ~ '^[A-Z]{4}[0-9]{4}$'),
  kind public.resource_kind not null,
  title text not null check (char_length(title) between 2 and 200),
  description text check (char_length(description) <= 1000),
  file_path text not null,
  file_size bigint,
  status public.resource_status not null default 'pending',
  submitted_by_name text check (char_length(submitted_by_name) <= 100),
  submitted_by_email text check (char_length(submitted_by_email) <= 200),
  uploaded_by uuid references auth.users (id),
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index resources_course_idx on public.resources (course_code, kind) where status = 'approved';
create index resources_pending_idx on public.resources (created_at) where status = 'pending';

create or replace function public.is_team_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_members where user_id = auth.uid());
$$;

alter table public.team_members enable row level security;
alter table public.resources enable row level security;

create policy "team reads team" on public.team_members
  for select to authenticated using (public.is_team_member());

-- Everyone sees approved files; the team sees everything.
create policy "read approved" on public.resources
  for select to anon, authenticated using (status = 'approved' or public.is_team_member());

-- Students (no login) can only submit pending items into the incoming/ folder.
create policy "students submit" on public.resources
  for insert to anon, authenticated
  with check (status = 'pending' and uploaded_by is null and reviewed_by is null
              and file_path like 'incoming/%');

create policy "team inserts" on public.resources
  for insert to authenticated with check (public.is_team_member());
create policy "team updates" on public.resources
  for update to authenticated using (public.is_team_member()) with check (public.is_team_member());
create policy "team deletes" on public.resources
  for delete to authenticated using (public.is_team_member());

-- Storage: one public bucket, PDF only, 50 MB max.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resources', 'resources', true, 52428800, array['application/pdf'])
on conflict (id) do nothing;

create policy "students upload to incoming" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'resources' and (storage.foldername(name))[1] = 'incoming');

create policy "team manages files" on storage.objects
  for all to authenticated
  using (bucket_id = 'resources' and public.is_team_member())
  with check (bucket_id = 'resources' and public.is_team_member());
