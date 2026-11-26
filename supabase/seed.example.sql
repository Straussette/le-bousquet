-- First members and split keys. Copy, replace names and e-mails, and run once
-- in the Supabase SQL editor after the migration. Afterwards, everything is done in the app.

insert into members (display_name, role, email, color) values
  ('Prénom 1', 'gestionnaire', 'premiere@example.org', '#b5651d'),
  ('Prénom 2', 'gestionnaire', 'deuxieme@example.org', '#5b7f4b'),
  ('Prénom 3', 'gestionnaire', null, '#4a6b8a'); -- no account: managed by the others

with k as (
  insert into split_keys (name, kind) values ('Les trois propriétaires', 'parts') returning id
)
insert into split_key_shares (key_id, member_id, weight)
select k.id, m.id, 1 from k, members m where m.role = 'gestionnaire';

insert into split_keys (name, kind, weight_by_people)
values ('Électricité et eau (selon la présence)', 'presence', true);
