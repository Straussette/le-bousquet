-- Invitation links per role, recurring charges, files attached to expenses.

-- 1. Invitation links. Whoever opens a valid link and signs in becomes a member with its role.
create table invites (
  token uuid primary key default gen_random_uuid(),
  role member_role not null,
  revoked boolean not null default false,
  created_by uuid references members (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index invites_one_active_per_role on invites (role) where not revoked;

alter table invites enable row level security;
create policy manage_invites on invites for all using (is_gestionnaire()) with check (is_gestionnaire());
grant select, insert, update, delete on invites to authenticated;

create function join_house(invite uuid, name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  inv invites;
  mid uuid;
  mail text;
  palette text[] := array['#b5651d', '#5b7f4b', '#4a6b8a', '#a8517a', '#8a7a2e', '#6d5a99', '#c0504d', '#2f8a86', '#7a6a5a'];
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  select id into mid from members where user_id = auth.uid();
  if mid is not null then
    return mid;
  end if;
  select * into inv from invites where token = invite and not revoked;
  if not found then
    raise exception 'Ce lien d''invitation n''est plus valable.' using errcode = '22023';
  end if;
  if length(trim(coalesce(name, ''))) = 0 then
    raise exception 'Prénom manquant.' using errcode = '22023';
  end if;
  select lower(email) into mail from auth.users where id = auth.uid();
  -- A member already added with this e-mail keeps its record and role.
  update members set user_id = auth.uid() where email = mail and user_id is null returning id into mid;
  if mid is not null then
    return mid;
  end if;
  insert into members (display_name, role, email, user_id, color)
  values (trim(name), inv.role, mail, auth.uid(), palette[1 + (select count(*) from members) % array_length(palette, 1)])
  returning id into mid;
  return mid;
end;
$$;
grant execute on function join_house to authenticated;

-- 2a. A presence key may name a fixed-share key to use when nobody came during the period
-- (the house still pays its subscriptions when empty).
alter table split_keys add column fallback_key_id uuid references split_keys (id) on delete set null;

-- 2. Recurring charges: a template (label, key, frequency); each bill is an ordinary expense
-- with its own amount, linked to the charge and to the period it covers.
create type charge_frequency as enum ('mensuel', 'bimestriel', 'trimestriel', 'semestriel', 'annuel');

create table recurring_charges (
  id uuid primary key default gen_random_uuid(),
  label text not null check (length(trim(label)) > 0),
  category text not null default 'autre',
  frequency charge_frequency not null,
  first_period date not null check (extract(day from first_period) = 1),
  key_id uuid not null references split_keys (id) on delete restrict,
  usual_payer uuid references members (id) on delete set null,
  usual_amount_cents bigint check (usual_amount_cents is null or usual_amount_cents > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table recurring_charges enable row level security;
create policy read_charges on recurring_charges for select using (current_member_id() is not null);
create policy write_charges on recurring_charges for all using (is_gestionnaire()) with check (is_gestionnaire());
grant select, insert, update, delete on recurring_charges to authenticated;

alter table expenses add column recurring_id uuid references recurring_charges (id) on delete set null;
alter table expenses add column recurring_period date;
create unique index expenses_one_per_period on expenses (recurring_id, recurring_period) where recurring_id is not null;

-- 3. Files attached to an expense (receipts, subscriptions). Every member can read them;
-- whoever may edit the expense may add or remove them.
create table expense_files (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references expenses (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0,
  created_by uuid references members (id) on delete set null,
  created_at timestamptz not null default now()
);

create function can_edit_expense(eid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_gestionnaire() or exists (select 1 from expenses where id = eid and created_by = current_member_id())
$$;
grant execute on function can_edit_expense to authenticated;

alter table expense_files enable row level security;
create policy read_expense_files on expense_files for select using (current_member_id() is not null);
create policy write_expense_files on expense_files for all using (can_edit_expense(expense_id)) with check (can_edit_expense(expense_id));
grant select, insert, update, delete on expense_files to authenticated;

-- Files at '<expense id>/<file id>/<file name>'.
insert into storage.buckets (id, name, public, file_size_limit)
values ('receipts', 'receipts', false, 20971520)
on conflict (id) do nothing;

create function receipt_expense_id(path text) returns uuid
language sql immutable as $$
  select case when split_part(path, '/', 1) ~ '^[0-9a-f-]{36}$' then split_part(path, '/', 1)::uuid end
$$;

create policy receipts_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.current_member_id() is not null);
create policy receipts_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.can_edit_expense(public.receipt_expense_id(name)));
create policy receipts_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.can_edit_expense(public.receipt_expense_id(name)));
