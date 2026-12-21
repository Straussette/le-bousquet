-- Visitors without an account reach only the guest guide (public_guide).
-- Supabase grants everything to anon by default; RLS already hides every row,
-- this removes the access itself and keeps the helper functions off the API.

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;
grant execute on function public_guide(uuid) to anon;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon, public;

-- Trigger functions are never called directly.
revoke execute on function link_member_on_signup() from authenticated;
revoke execute on function guard_guide_share_token() from authenticated;

alter function receipt_expense_id(text) set search_path = '';
