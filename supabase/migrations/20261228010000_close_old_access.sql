-- Run this AFTER the site version that uses 20261228000000_answers_submissions_usage.sql is online.
-- It closes the ways in that only the older version needed.

-- Questions stay readable, their answers do not. They come from quiz_answers().
revoke select on public.quiz_questions from public, anon, authenticated;
grant select (id, quiz_id, position, question, options, fixed_order) on public.quiz_questions to anon, authenticated;

-- Students send files through submit_resource() and the private bucket only.
drop policy if exists "students submit" on public.resources;
revoke insert on public.resources from anon;
drop policy if exists "students upload to incoming" on storage.objects;

-- Counting without saying who is counted.
drop function if exists public.track_usage(text, text);

notify pgrst, 'reload schema';
