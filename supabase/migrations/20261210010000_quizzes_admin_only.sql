-- Only team members (admins) can create quizzes; students no longer submit them.
drop policy if exists "students submit quizzes" on public.quizzes;
drop policy if exists "students add questions to pending quiz" on public.quiz_questions;
revoke insert on public.quizzes, public.quiz_questions from anon;
drop function if exists public.quiz_is_pending(uuid);
