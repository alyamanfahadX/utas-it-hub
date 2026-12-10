-- 1) More file formats: PowerPoint, Word, Excel, images, plain text and zip, up to 100 MB.
update storage.buckets
set file_size_limit = 104857600,
    allowed_mime_types = array[
      'application/pdf',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'image/png', 'image/jpeg', 'image/webp',
      'text/plain',
      'application/zip', 'application/x-zip-compressed'
    ]
where id = 'resources';

alter table public.resources add column if not exists mime_type text;
alter table public.resources add column if not exists file_name text;

-- 2) Multiple-choice quizzes.
create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  course_code text not null check (course_code ~ '^[A-Z]{4}[0-9]{4}$'),
  title text not null check (char_length(title) between 2 and 200),
  description text check (char_length(description) <= 1000),
  status public.resource_status not null default 'pending',
  submitted_by_name text check (char_length(submitted_by_name) <= 100),
  submitted_by_email text check (char_length(submitted_by_email) <= 200),
  created_by uuid references auth.users (id),
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index quizzes_course_idx on public.quizzes (course_code) where status = 'approved';

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  position int not null,
  question text not null check (char_length(question) between 1 and 2000),
  options text[] not null check (array_length(options, 1) between 2 and 6),
  correct_index int not null check (correct_index >= 0 and correct_index < array_length(options, 1)),
  explanation text check (char_length(explanation) <= 2000),
  unique (quiz_id, position)
);

-- True while a quiz is still waiting for review (bypasses RLS so students can add questions to their own new quiz).
create or replace function public.quiz_is_pending(qid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.quizzes where id = qid and status = 'pending' and created_by is null
                 and created_at > now() - interval '1 hour');
$$;

alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;

create policy "read approved quizzes" on public.quizzes
  for select to anon, authenticated using (status = 'approved' or public.is_team_member());
create policy "students submit quizzes" on public.quizzes
  for insert to anon, authenticated
  with check (status = 'pending' and created_by is null and reviewed_by is null);
create policy "team manages quizzes" on public.quizzes
  for all to authenticated using (public.is_team_member()) with check (public.is_team_member());

create policy "read questions of visible quizzes" on public.quiz_questions
  for select to anon, authenticated
  using (exists (select 1 from public.quizzes q where q.id = quiz_id));
create policy "students add questions to pending quiz" on public.quiz_questions
  for insert to anon, authenticated with check (public.quiz_is_pending(quiz_id));
create policy "team manages questions" on public.quiz_questions
  for all to authenticated using (public.is_team_member()) with check (public.is_team_member());

grant select, insert on public.quizzes, public.quiz_questions to anon;
grant select, insert, update, delete on public.quizzes, public.quiz_questions to authenticated;
grant execute on function public.quiz_is_pending(uuid) to anon, authenticated;
