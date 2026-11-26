-- Le Bousquet v1: members, stays, split keys, expenses, settlements.

create type member_role as enum ('gestionnaire', 'utilisateur');
create type split_key_kind as enum ('parts', 'presence');
create type split_mode as enum ('key', 'equal', 'custom');

create table members (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (length(trim(display_name)) > 0),
  role member_role not null default 'utilisateur',
  email text unique check (email is null or email = lower(email)),
  user_id uuid unique references auth.users (id) on delete set null,
  color text not null default '#6b8e5a',
  created_at timestamptz not null default now()
);

create table stays (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members (id) on delete cascade,
  arrival date not null,
  departure date not null,
  people int not null default 1 check (people >= 1),
  note text not null default '',
  created_by uuid references members (id) on delete set null,
  created_at timestamptz not null default now(),
  check (departure > arrival)
);
create index stays_dates on stays (arrival, departure);

create table split_keys (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  kind split_key_kind not null,
  weight_by_people boolean not null default true,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table split_key_shares (
  key_id uuid not null references split_keys (id) on delete cascade,
  member_id uuid not null references members (id) on delete cascade,
  weight numeric not null check (weight > 0),
  primary key (key_id, member_id)
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  label text not null check (length(trim(label)) > 0),
  amount_cents bigint not null check (amount_cents > 0),
  spent_on date not null,
  category text not null default 'autre',
  paid_by uuid not null references members (id) on delete restrict,
  split_mode split_mode not null,
  key_id uuid references split_keys (id) on delete restrict,
  period_start date,
  period_end date,
  created_by uuid references members (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((split_mode = 'key') = (key_id is not null)),
  check (period_start is null or period_end is null or period_end > period_start)
);

-- Participants for 'equal' (weight 1) and 'custom' modes.
create table expense_participants (
  expense_id uuid not null references expenses (id) on delete cascade,
  member_id uuid not null references members (id) on delete restrict,
  weight numeric not null check (weight > 0),
  primary key (expense_id, member_id)
);

create table settlements (
  id uuid primary key default gen_random_uuid(),
  from_member uuid not null references members (id) on delete restrict,
  to_member uuid not null references members (id) on delete restrict,
  amount_cents bigint not null check (amount_cents > 0),
  paid_on date not null default current_date,
  created_by uuid references members (id) on delete set null,
  created_at timestamptz not null default now(),
  check (from_member <> to_member)
);

-- Helpers. security definer so they can read members under RLS.
create function current_member_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from members where user_id = auth.uid()
$$;

create function is_gestionnaire() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where user_id = auth.uid() and role = 'gestionnaire')
$$;

-- Link an account to its member on first sign-in, by email.
create function link_member_on_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update members set user_id = new.id
  where email = lower(new.email) and user_id is null;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function link_member_on_signup();

-- Called by the app after sign-in, for accounts created before their member.
create function claim_member() returns uuid
language plpgsql security definer set search_path = public as $$
declare
  mid uuid;
begin
  update members m set user_id = auth.uid()
  from auth.users u
  where u.id = auth.uid() and m.email = lower(u.email) and m.user_id is null;
  select id into mid from members where user_id = auth.uid();
  return mid;
end;
$$;

-- Row level security.
alter table members enable row level security;
alter table stays enable row level security;
alter table split_keys enable row level security;
alter table split_key_shares enable row level security;
alter table expenses enable row level security;
alter table expense_participants enable row level security;
alter table settlements enable row level security;

-- Every linked member reads everything.
create policy read_members on members for select using (current_member_id() is not null);
create policy read_stays on stays for select using (current_member_id() is not null);
create policy read_keys on split_keys for select using (current_member_id() is not null);
create policy read_key_shares on split_key_shares for select using (current_member_id() is not null);
create policy read_expenses on expenses for select using (current_member_id() is not null);
create policy read_participants on expense_participants for select using (current_member_id() is not null);
create policy read_settlements on settlements for select using (current_member_id() is not null);

-- Members, keys: gestionnaires only.
create policy write_members on members for all using (is_gestionnaire()) with check (is_gestionnaire());
create policy write_keys on split_keys for all using (is_gestionnaire()) with check (is_gestionnaire());
create policy write_key_shares on split_key_shares for all using (is_gestionnaire()) with check (is_gestionnaire());

-- Stays: one's own, or anyone's for gestionnaires.
create policy write_stays on stays for all
  using (is_gestionnaire() or member_id = current_member_id())
  with check (is_gestionnaire() or member_id = current_member_id());

-- Expenses: add one you paid; edit/delete your own; gestionnaires do anything.
create policy insert_expenses on expenses for insert
  with check (is_gestionnaire() or (paid_by = current_member_id() and created_by = current_member_id()));
create policy update_expenses on expenses for update
  using (is_gestionnaire() or created_by = current_member_id())
  with check (is_gestionnaire() or (paid_by = current_member_id() and created_by = current_member_id()));
create policy delete_expenses on expenses for delete
  using (is_gestionnaire() or created_by = current_member_id());

create policy write_participants on expense_participants for all
  using (exists (select 1 from expenses e where e.id = expense_id
    and (is_gestionnaire() or e.created_by = current_member_id())))
  with check (exists (select 1 from expenses e where e.id = expense_id
    and (is_gestionnaire() or e.created_by = current_member_id())));

-- Settlements: the payer records it, or a gestionnaire.
create policy insert_settlements on settlements for insert
  with check (is_gestionnaire() or (from_member = current_member_id() and created_by = current_member_id()));
create policy delete_settlements on settlements for delete
  using (is_gestionnaire() or created_by = current_member_id());

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function current_member_id, is_gestionnaire, claim_member to authenticated;
