-- A result can carry an owner-written note and can be deleted by its owner.
--
-- Deleting a session also removes its answers: session_answers.session_id references practice_sessions with
-- ON DELETE CASCADE, and referential actions are not subject to row-level security. That is why no delete policy
-- is added to session_answers (it stays select / insert only); the owner-only delete on the session is the single gate.

alter table public.practice_sessions
  add column note text null
  constraint practice_sessions_note_length check (note is null or char_length(note) between 1 and 100);

create policy "practice_sessions_delete_own"
  on public.practice_sessions for delete to authenticated
  using (user_id = (select auth.uid()));
