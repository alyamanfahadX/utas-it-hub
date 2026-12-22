-- 1) Save a quiz and all its questions in one transaction. Saving used to delete the old questions
--    and insert the new ones in separate requests, so a dropped connection could empty a live quiz.
--    Questions keep their id, so reports and a student's saved progress survive an edit.
create or replace function public.save_quiz(
  p_id uuid, p_course text, p_title text, p_description text, p_questions jsonb
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  saved int;
begin
  if not public.is_team_member() then
    raise exception 'only team members can save quizzes' using errcode = '42501';
  end if;
  if coalesce(jsonb_typeof(p_questions), '') <> 'array' or jsonb_array_length(p_questions) = 0 then
    raise exception 'a quiz needs at least one question' using errcode = '22023';
  end if;

  insert into public.quizzes (id, course_code, title, description, status, created_by, reviewed_by, reviewed_at)
  values (p_id, p_course, p_title, p_description, 'approved', auth.uid(), auth.uid(), now())
  on conflict (id) do update
    set course_code = excluded.course_code, title = excluded.title, description = excluded.description;

  delete from public.quiz_questions q
  where q.quiz_id = p_id
    and not exists (select 1 from jsonb_array_elements(p_questions) x where (x ->> 'id')::uuid = q.id);
  -- Free the old positions first, so a reorder never trips over unique (quiz_id, position).
  update public.quiz_questions set position = -position - 1 where quiz_id = p_id;

  insert into public.quiz_questions as q (id, quiz_id, position, question, options, correct_index, explanation)
  select coalesce((x.value ->> 'id')::uuid, gen_random_uuid()), p_id, (x.ordinality - 1)::int,
         x.value ->> 'question', array(select jsonb_array_elements_text(x.value -> 'options')),
         (x.value ->> 'correct_index')::int, x.value ->> 'explanation'
  from jsonb_array_elements(p_questions) with ordinality x
  on conflict (id) do update
    set position = excluded.position, question = excluded.question, options = excluded.options,
        correct_index = excluded.correct_index, explanation = excluded.explanation
    where q.quiz_id = p_id;
  get diagnostics saved = row_count;
  if saved <> jsonb_array_length(p_questions) then
    raise exception 'a question belongs to another quiz' using errcode = '22023';
  end if;
end;
$$;
revoke execute on function public.save_quiz(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.save_quiz(uuid, text, text, text, jsonb) to authenticated;

-- 2) Students can say that a question has a mistake. Only the team can read the reports.
create table public.question_reports (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  reason text not null check (reason in ('wrong_answer', 'unclear', 'typo', 'other')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index question_reports_question_idx on public.question_reports (question_id);
create index question_reports_quiz_idx on public.question_reports (quiz_id);

alter table public.question_reports enable row level security;
create policy "team reads reports" on public.question_reports
  for select to authenticated using (public.is_team_member());
create policy "team resolves reports" on public.question_reports
  for update to authenticated using (public.is_team_member()) with check (public.is_team_member());
revoke all on public.question_reports from anon, authenticated;
grant select on public.question_reports to authenticated;
grant update (resolved_at) on public.question_reports to authenticated;

-- Reports come in through this function only: it checks the question is live, and stops storing once a
-- question already has 10 open reports or the site has 500, so nobody can flood the table.
create or replace function public.report_question(p_question uuid, p_reason text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_quiz uuid;
begin
  select q.quiz_id into v_quiz
  from public.quiz_questions q join public.quizzes z on z.id = q.quiz_id
  where q.id = p_question and z.status = 'approved';
  if v_quiz is null then
    raise exception 'question not found' using errcode = 'P0002';
  end if;
  if (select count(*) from public.question_reports where question_id = p_question and resolved_at is null) >= 10
     or (select count(*) from public.question_reports where resolved_at is null) >= 500 then
    return;
  end if;
  insert into public.question_reports (quiz_id, question_id, reason, note)
  values (v_quiz, p_question, p_reason, nullif(btrim(p_note), ''));
end;
$$;
revoke execute on function public.report_question(uuid, text, text) from public;
grant execute on function public.report_question(uuid, text, text) to anon, authenticated;
