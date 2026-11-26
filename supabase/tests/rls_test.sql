-- Run after auth_stub.sql and the migrations. Fails on the first broken expectation.
\set ON_ERROR_STOP on

insert into members (id, display_name, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'Anne', 'gestionnaire', 'anne@example.org'),
  ('00000000-0000-0000-0000-00000000000b', 'Léa', 'utilisateur', 'lea@example.org'),
  ('00000000-0000-0000-0000-00000000000c', 'Pierre', 'gestionnaire', null);

-- Sign-up links accounts by email (case-insensitive).
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-00000000000a', 'Anne@Example.org'),
  ('10000000-0000-0000-0000-00000000000b', 'lea@example.org'),
  ('10000000-0000-0000-0000-00000000000f', 'stranger@example.org');

do $$ begin
  assert (select user_id from members where display_name = 'Anne') = '10000000-0000-0000-0000-00000000000a', 'Anne linked';
  assert (select user_id from members where display_name = 'Léa') = '10000000-0000-0000-0000-00000000000b', 'Léa linked';
end $$;

set role authenticated;

-- Stranger sees nothing.
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000f';
do $$ begin
  assert (select count(*) from members) = 0, 'stranger sees no members';
end $$;

-- Léa (utilisateur): reads, writes only her own stays and expenses.
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000b';
do $$ begin
  assert (select count(*) from members) = 3, 'Léa sees members';
end $$;
insert into stays (member_id, arrival, departure, people, created_by)
values ('00000000-0000-0000-0000-00000000000b', '2026-07-01', '2026-07-08', 3, '00000000-0000-0000-0000-00000000000b');
do $$ begin
  begin
    insert into stays (member_id, arrival, departure) values ('00000000-0000-0000-0000-00000000000a', '2026-07-01', '2026-07-02');
    raise exception 'Léa must not add a stay for Anne';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into split_keys (name, kind) values ('Hack', 'parts');
    raise exception 'Léa must not create keys';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into expenses (label, amount_cents, spent_on, paid_by, split_mode, created_by)
    values ('Fake', 100, '2026-07-02', '00000000-0000-0000-0000-00000000000a', 'equal', '00000000-0000-0000-0000-00000000000b');
    raise exception 'Léa must not record an expense paid by Anne';
  exception when insufficient_privilege then null;
  end;
  begin
    update members set role = 'gestionnaire' where display_name = 'Léa';
    -- RLS hides the row from update: nothing changes.
  end;
end $$;
insert into expenses (id, label, amount_cents, spent_on, paid_by, split_mode, created_by)
values ('20000000-0000-0000-0000-000000000001', 'Courses', 4500, '2026-07-02',
        '00000000-0000-0000-0000-00000000000b', 'equal', '00000000-0000-0000-0000-00000000000b');
insert into expense_participants values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 1),
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 1);

-- Anne (gestionnaire): keys, stays for Pierre (no account), any expense.
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000a';
insert into split_keys (id, name, kind) values ('30000000-0000-0000-0000-000000000001', 'Les trois propriétaires', 'parts');
insert into split_key_shares values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 1),
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 1);
insert into stays (member_id, arrival, departure) values ('00000000-0000-0000-0000-00000000000c', '2026-08-01', '2026-08-03');
insert into expenses (label, amount_cents, spent_on, paid_by, split_mode, key_id, created_by)
values ('Taxe foncière', 120000, '2026-10-15', '00000000-0000-0000-0000-00000000000c', 'key',
        '30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a');
delete from expenses where id = '20000000-0000-0000-0000-000000000001';

reset role;
do $$ begin
  assert (select role from members where display_name = 'Léa') = 'utilisateur', 'Léa still utilisateur';
  assert (select count(*) from stays) = 2, 'two stays';
  assert (select count(*) from expenses) = 1, 'gestionnaire deleted Léa expense';
end $$;

-- claim_member links an account created before its member.
insert into members (display_name, email) values ('Tom', 'tom@example.org');
insert into members (display_name, email) values ('Zoé', 'zoe@example.org');
update members set user_id = null where email = 'zoe@example.org';
insert into auth.users (id, email) values ('10000000-0000-0000-0000-0000000000aa', 'late@example.org');
insert into members (display_name, email) values ('Late', 'late@example.org');
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000aa';
do $$ begin
  assert claim_member() is not null, 'late account claims its member';
end $$;
reset role;

\echo 'RLS tests passed'
