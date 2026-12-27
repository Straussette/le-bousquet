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

-- Documents: managers only, unless shared with everyone.
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000a';
insert into documents (title, storage_path, file_name, created_by) values
  ('Taxe foncière 2026', 'd1/taxe.pdf', 'taxe.pdf', '00000000-0000-0000-0000-00000000000a');
insert into documents (title, storage_path, file_name, visibility) values
  ('Attestation d''assurance', 'd2/assurance.pdf', 'assurance.pdf', 'tous');
insert into storage.objects (bucket_id, name) values ('documents', 'd1/taxe.pdf'), ('documents', 'd2/assurance.pdf');
do $$ begin
  assert (select count(*) from documents) = 2, 'Anne sees both documents';
  assert (select count(*) from storage.objects) = 2, 'Anne sees both files';
end $$;

set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000b';
do $$ begin
  assert (select count(*) from documents) = 1, 'Léa sees only the shared document';
  assert (select title from documents) = 'Attestation d''assurance', 'the shared one';
  assert (select count(*) from storage.objects) = 1, 'Léa sees only the shared file';
  begin
    insert into storage.objects (bucket_id, name) values ('documents', 'x/hack.pdf');
    raise exception 'Léa must not upload';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into documents (title, storage_path, file_name) values ('Hack', 'x/hack.pdf', 'hack.pdf');
    raise exception 'Léa must not add documents';
  exception when insufficient_privilege then null;
  end;
end $$;
delete from storage.objects;
update documents set visibility = 'gestionnaires';

set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000f';
do $$ begin
  assert (select count(*) from documents) = 0, 'stranger sees no documents';
end $$;
reset role;
do $$ begin
  assert (select count(*) from storage.objects) = 2, 'Léa deleted no file';
  assert (select count(*) from documents where visibility = 'tous') = 1, 'Léa changed no document';
end $$;

-- Invitation links.
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000a';
insert into invites (token, role) values
  ('40000000-0000-0000-0000-000000000001', 'utilisateur'),
  ('40000000-0000-0000-0000-000000000002', 'gestionnaire');
do $$ begin
  begin
    insert into invites (role) values ('utilisateur');
    raise exception 'only one active link per role';
  exception when unique_violation then null;
  end;
end $$;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000b';
do $$ begin
  assert (select count(*) from invites) = 0, 'utilisateurs cannot read links';
end $$;
reset role;
insert into auth.users (id, email) values ('10000000-0000-0000-0000-0000000000c1', 'cousin@example.org'),
  ('10000000-0000-0000-0000-0000000000c2', 'tante@example.org'), ('10000000-0000-0000-0000-0000000000c3', 'tom@example.org');
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000c1';
do $$ begin
  begin
    perform join_house('40000000-0000-0000-0000-0000000000ff', 'Cousin');
    raise exception 'unknown link must fail';
  exception when invalid_parameter_value then null;
  end;
  assert join_house('40000000-0000-0000-0000-000000000001', ' Jules ') is not null, 'cousin joins';
  assert (select role from members where user_id = auth.uid()) = 'utilisateur', 'as utilisateur';
  assert (select display_name from members where user_id = auth.uid()) = 'Jules', 'trimmed name';
  assert join_house('40000000-0000-0000-0000-000000000002', 'Jules') = current_member_id(), 'joining twice keeps the member';
  assert (select role from members where user_id = auth.uid()) = 'utilisateur', 'second link does not promote';
end $$;
set request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000c2';
do $$ begin
  perform join_house('40000000-0000-0000-0000-000000000002', 'Tante');
  assert is_gestionnaire(), 'tante joins as gestionnaire';
end $$;
-- Tom was added by e-mail as utilisateur: the gestionnaire link links his record, keeps his role.
set request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000c3';
do $$ begin
  perform join_house('40000000-0000-0000-0000-000000000002', 'Thomas');
  assert (select display_name || '/' || role from members where user_id = auth.uid()) = 'Tom/utilisateur', 'existing record reused';
end $$;
reset role;
update invites set revoked = true where role = 'utilisateur';
insert into auth.users (id, email) values ('10000000-0000-0000-0000-0000000000c4', 'late2@example.org');
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000c4';
do $$ begin
  begin
    perform join_house('40000000-0000-0000-0000-000000000001', 'Late');
    raise exception 'revoked link must fail';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- Recurring charges and receipts.
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000a';
insert into recurring_charges (id, label, frequency, first_period, key_id) values
  ('50000000-0000-0000-0000-000000000001', 'EDF', 'bimestriel', '2026-01-01', '30000000-0000-0000-0000-000000000001');
insert into expenses (id, label, amount_cents, spent_on, paid_by, split_mode, key_id, created_by, recurring_id, recurring_period)
values ('20000000-0000-0000-0000-000000000002', 'EDF', 9000, '2026-03-05', '00000000-0000-0000-0000-00000000000a', 'key',
  '30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '50000000-0000-0000-0000-000000000001', '2026-01-01');
do $$ begin
  begin
    insert into expenses (label, amount_cents, spent_on, paid_by, split_mode, key_id, recurring_id, recurring_period)
    values ('EDF bis', 1, '2026-03-05', '00000000-0000-0000-0000-00000000000a', 'key',
      '30000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '2026-01-01');
    raise exception 'one bill per period';
  exception when unique_violation then null;
  end;
end $$;
insert into storage.objects (bucket_id, name) values ('receipts', '20000000-0000-0000-0000-000000000002/f1/edf.pdf');
insert into expense_files (expense_id, storage_path, file_name) values
  ('20000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002/f1/edf.pdf', 'edf.pdf');

set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000b';
insert into expenses (id, label, amount_cents, spent_on, paid_by, split_mode, created_by)
values ('20000000-0000-0000-0000-000000000003', 'Pain', 500, '2026-07-03', '00000000-0000-0000-0000-00000000000b', 'equal', '00000000-0000-0000-0000-00000000000b');
insert into storage.objects (bucket_id, name) values ('receipts', '20000000-0000-0000-0000-000000000003/f2/ticket.jpg');
insert into expense_files (expense_id, storage_path, file_name) values
  ('20000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000003/f2/ticket.jpg', 'ticket.jpg');
do $$ begin
  assert (select count(*) from recurring_charges) = 1, 'Léa reads charges';
  assert (select count(*) from expense_files) = 2, 'Léa reads all receipts';
  assert (select count(*) from storage.objects where bucket_id = 'receipts') = 2, 'Léa reads receipt files';
  begin
    insert into storage.objects (bucket_id, name) values ('receipts', '20000000-0000-0000-0000-000000000002/x/hack.pdf');
    raise exception 'Léa must not attach to Anne''s expense';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('receipts', 'not-a-uuid/x.pdf');
    raise exception 'bad path must be refused';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into recurring_charges (label, frequency, first_period, key_id) values ('X', 'annuel', '2026-01-01', '30000000-0000-0000-0000-000000000001');
    raise exception 'Léa must not create charges';
  exception when insufficient_privilege then null;
  end;
end $$;
delete from expense_files where file_name = 'edf.pdf';
delete from storage.objects where name like '20000000-0000-0000-0000-000000000002/%';
reset role;
do $$ begin
  assert (select count(*) from expense_files) = 2, 'Léa removed no file of Anne';
  assert (select count(*) from storage.objects where bucket_id = 'receipts') = 2, 'Léa deleted no receipt of Anne';
end $$;

-- Guest guide.
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000b';
update guide_settings set intro = 'Bienvenue', latitude = 45.2, longitude = 2.1;
insert into guide_items (kind, title, url) values ('info', 'Wi-Fi', ''), ('reco', 'Marché', 'https://example.org');
insert into guide_items (kind, title, body, family_only, created_by) values
  ('info', 'Code du portail', '1234', true, '00000000-0000-0000-0000-00000000000b');
insert into guide_items (kind, category, title, phone, address, created_by) values
  ('reco', 'manger', 'Auberge', '05 00 00 00 04', 'Le bourg', '00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert (select intro from guide_settings) = 'Bienvenue', 'Léa edits the guide';
  begin
    update guide_settings set share_token = gen_random_uuid();
    raise exception 'Léa must not change the link';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into guide_items (kind, title, url) values ('reco', 'X', 'javascript:alert(1)');
    raise exception 'bad url must be refused';
  exception when check_violation then null;
  end;
end $$;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000a';
update guide_settings set share_token = '60000000-0000-0000-0000-000000000001';

-- Hikes: loaded outside the app, read by members, written by nobody (managers included).
reset role;
insert into hikes (name, distance_m, climb_m, duration_min, trail_min, path_percent, track) values ('Le petit tour', 3000, 50, 60, 25, 80, '[[46,2,300],[46.01,2,310]]');
insert into hike_paths (line) values ('[[46,2],[46.01,2]]');
set role authenticated;
do $$ begin
  assert (select count(*) from hikes) = 1 and (select count(*) from hike_paths) = 1, 'members see the hikes';
  begin
    update hikes set name = 'X';
    assert false, 'nobody changes a hike from the app';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into hike_paths (line) values ('[[1,1],[2,2]]');
    assert false, 'nobody adds a path from the app';
  exception when insufficient_privilege then null;
  end;
end $$;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000f';
do $$ begin
  assert (select count(*) from hikes) = 0 and (select count(*) from hike_paths) = 0, 'stranger sees no hikes';
end $$;

set role anon;
set request.jwt.claim.sub = '';
do $$ begin
  assert not exists (
    select 1 from information_schema.role_table_grants
    where grantee = 'anon' and table_schema = 'public'), 'anon has no right on any table';
  begin
    perform count(*) from members;
    assert false, 'anon cannot read members';
  exception when insufficient_privilege then null;
  end;
  begin
    perform is_gestionnaire();
    assert false, 'anon cannot call helpers';
  exception when insufficient_privilege then null;
  end;
  assert public_guide('60000000-0000-0000-0000-000000000002') is null, 'wrong token gives nothing';
  assert (public_guide('60000000-0000-0000-0000-000000000001') ->> 'intro') = 'Bienvenue', 'right token gives the guide';
  assert json_array_length(public_guide('60000000-0000-0000-0000-000000000001') -> 'items') = 3, 'with its items';
  assert position('Code du portail' in public_guide('60000000-0000-0000-0000-000000000001')::text) = 0, 'family-only entries stay out';
  assert position('1234' in public_guide('60000000-0000-0000-0000-000000000001')::text) = 0, 'family-only text stays out';
  assert (select x ->> 'phone' from json_array_elements(public_guide('60000000-0000-0000-0000-000000000001') -> 'items') x
    where x ->> 'title' = 'Auberge') = '05 00 00 00 04', 'tips carry their phone';
  assert (public_guide('60000000-0000-0000-0000-000000000001')::text like '%created_by%') = false, 'who added a tip is not shown to guests';
  assert (public_guide('60000000-0000-0000-0000-000000000001') -> 'items' -> 0 ->> 'important') = 'false', 'with the important flag';
  assert (public_guide('60000000-0000-0000-0000-000000000001')::jsonb ? 'share_token') = false, 'token not leaked';
  assert public_hikes('60000000-0000-0000-0000-000000000002') is null, 'wrong token gives no hikes';
  assert (public_hikes('60000000-0000-0000-0000-000000000001') -> 'hikes' -> 0 ->> 'name') = 'Le petit tour', 'the guide link gives the hikes';
  assert (public_hikes('60000000-0000-0000-0000-000000000001') -> 'hikes' -> 0 ->> 'trail_min') = '25', 'with the trail time';
  assert json_array_length(public_hikes('60000000-0000-0000-0000-000000000001') -> 'paths') = 1, 'and the paths';
end $$;
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000a';
update guide_settings set share_token = null;
set role anon;
set request.jwt.claim.sub = '';
do $$ begin
  assert public_guide('60000000-0000-0000-0000-000000000001') is null, 'turned-off link gives nothing';
  assert public_hikes('60000000-0000-0000-0000-000000000001') is null, 'nor the hikes';
end $$;
reset role;

-- Rentals and income: managers only.
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000b';
do $$ begin
  begin
    insert into stays (member_id, arrival, departure, kind, rental_key_id, guest_name)
    values ('00000000-0000-0000-0000-00000000000b', '2026-08-01', '2026-08-08', 'location', '30000000-0000-0000-0000-000000000001', 'Dupont');
    raise exception 'Léa must not record a rental';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into expenses (label, amount_cents, spent_on, paid_by, split_mode, key_id, created_by, is_income)
    values ('Loyer', 90000, '2026-08-08', '00000000-0000-0000-0000-00000000000b', 'key', '30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', true);
    raise exception 'Léa must not record income';
  exception when insufficient_privilege then null;
  end;
end $$;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000a';
insert into stays (id, member_id, arrival, departure, people, kind, rental_key_id, guest_name)
values ('70000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '2026-08-01', '2026-08-08', 4, 'location', '30000000-0000-0000-0000-000000000001', 'Dupont');
insert into expenses (label, amount_cents, spent_on, paid_by, split_mode, key_id, created_by, is_income, stay_id)
values ('Loyer Dupont', 90000, '2026-08-08', '00000000-0000-0000-0000-00000000000a', 'key', '30000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-00000000000a', true, '70000000-0000-0000-0000-000000000001');
do $$ begin
  begin
    insert into stays (member_id, arrival, departure, kind) values ('00000000-0000-0000-0000-00000000000a', '2026-09-01', '2026-09-08', 'location');
    raise exception 'a rental needs a key';
  exception when check_violation then null;
  end;
end $$;
reset role;

-- Souvenirs: every member adds photos; each edits or removes their own, managers any.
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000b';
insert into photos (id, taken_on, width, height, created_by) values
  ('80000000-0000-0000-0000-000000000001', '2026-07-14', 2000, 1500, '00000000-0000-0000-0000-00000000000b');
insert into storage.objects (bucket_id, name) values
  ('photos', '80000000-0000-0000-0000-000000000001/photo.jpg'),
  ('photos', '80000000-0000-0000-0000-000000000001/thumb.jpg');
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000a';
insert into photos (id, taken_on, width, height, created_by) values
  ('80000000-0000-0000-0000-000000000002', '2026-07-15', 1500, 2000, '00000000-0000-0000-0000-00000000000a');
insert into storage.objects (bucket_id, name) values ('photos', '80000000-0000-0000-0000-000000000002/photo.jpg');
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000b';
do $$ begin
  assert (select count(*) from photos) = 2, 'Léa sees every photo';
  assert (select count(*) from storage.objects where bucket_id = 'photos') = 3, 'Léa sees every photo file';
  begin
    insert into photos (taken_on, width, height, created_by) values ('2026-07-16', 1, 1, '00000000-0000-0000-0000-00000000000a');
    raise exception 'Léa must not add a photo in Anne''s name';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('photos', '80000000-0000-0000-0000-000000000002/thumb.jpg');
    raise exception 'Léa must not upload into Anne''s photo';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('photos', '80000000-0000-0000-0000-000000000009/photo.jpg');
    raise exception 'a file needs its photo first';
  exception when insufficient_privilege then null;
  end;
  begin
    update photos set created_by = '00000000-0000-0000-0000-00000000000a' where id = '80000000-0000-0000-0000-000000000001';
    raise exception 'Léa must not give her photo to someone else';
  exception when insufficient_privilege then null;
  end;
end $$;
update photos set caption = 'Le lac' where id = '80000000-0000-0000-0000-000000000001';
update photos set caption = 'Piraté' where id = '80000000-0000-0000-0000-000000000002';
delete from storage.objects where name like '80000000-0000-0000-0000-000000000002/%';
delete from photos where id = '80000000-0000-0000-0000-000000000002';
do $$ begin
  assert (select caption from photos where id = '80000000-0000-0000-0000-000000000001') = 'Le lac', 'Léa captions her photo';
  assert (select caption from photos where id = '80000000-0000-0000-0000-000000000002') = '', 'Léa cannot caption Anne''s photo';
  assert (select count(*) from photos) = 2, 'Léa removed no photo of Anne';
  assert (select count(*) from storage.objects where bucket_id = 'photos') = 3, 'Léa removed no file of Anne';
end $$;
-- Comments: every member comments any photo; each removes their own, managers any.
insert into photo_comments (id, photo_id, member_id, body) values
  ('81000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', 'Quelle belle lumière');
do $$ begin
  begin
    insert into photo_comments (photo_id, member_id, body) values ('80000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Faux');
    raise exception 'Léa must not comment in Anne''s name';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into photo_comments (photo_id, member_id, body) values ('80000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', '   ');
    raise exception 'an empty comment is refused';
  exception when check_violation then null;
  end;
  begin
    update photo_comments set body = 'Modifié';
    raise exception 'comments cannot be edited';
  exception when insufficient_privilege then null;
  end;
end $$;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000a';
insert into photo_comments (id, photo_id, member_id, body) values
  ('81000000-0000-0000-0000-000000000002', '80000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Merci !'),
  ('81000000-0000-0000-0000-000000000003', '80000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Sur la photo de Léa');
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000b';
delete from photo_comments where id = '81000000-0000-0000-0000-000000000002';
do $$ begin
  assert (select count(*) from photo_comments) = 3, 'Léa sees every comment and cannot remove Anne''s';
end $$;
delete from photo_comments where id = '81000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from photo_comments) = 2, 'Léa removes her own comment';
end $$;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000f';
do $$ begin
  assert (select count(*) from photo_comments) = 0, 'stranger sees no comments';
end $$;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000b';
-- A manager can remove anyone's photo.
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000a';
delete from storage.objects where name like '80000000-0000-0000-0000-000000000001/%';
delete from photos where id = '80000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from photos) = 1, 'Anne removed Léa''s photo';
  assert (select count(*) from photo_comments) = 1, 'its comments went with it';
  assert (select count(*) from storage.objects where bucket_id = 'photos') = 1, 'and its files';
end $$;
-- A stranger sees no photo.
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000f';
do $$ begin
  assert (select count(*) from photos) = 0, 'stranger sees no photos';
  assert (select count(*) from storage.objects where bucket_id = 'photos') = 0, 'stranger sees no photo files';
end $$;
reset role;

-- A photo can belong to a hike; removing the hike keeps the photo.
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-00000000000b';
insert into photos (id, taken_on, width, height, created_by, hike_id)
select '80000000-0000-0000-0000-000000000009', '2026-07-03', 4, 3, '00000000-0000-0000-0000-00000000000b', id from hikes;
do $$ begin
  assert (select h.name from photos p join hikes h on h.id = p.hike_id where p.id = '80000000-0000-0000-0000-000000000009') = 'Le petit tour', 'Léa adds a photo to a hike';
end $$;
reset role;
delete from hikes;
do $$ begin
  assert (select hike_id is null from photos where id = '80000000-0000-0000-0000-000000000009'), 'the photo outlives the hike';
end $$;

\echo 'RLS tests passed'
