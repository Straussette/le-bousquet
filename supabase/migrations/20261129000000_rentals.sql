-- Rentals: a stay of tenants, managed by a manager (member_id = the manager in charge).
-- Their nights count in presence splits, charged to the owners through the rental's key.
-- Rent is recorded as income: an expense with is_income, credited to members through its split.

create type stay_kind as enum ('famille', 'location');

alter table stays add column kind stay_kind not null default 'famille';
alter table stays add column guest_name text not null default '';
alter table stays add column rental_key_id uuid references split_keys (id) on delete set null;
alter table stays add constraint rental_has_key check (kind = 'famille' or rental_key_id is not null);

alter table expenses add column is_income boolean not null default false;
alter table expenses add column stay_id uuid references stays (id) on delete set null;

-- Only managers record rentals and income.
drop policy write_stays on stays;
create policy write_stays on stays for all
  using (is_gestionnaire() or (member_id = current_member_id() and kind = 'famille'))
  with check (is_gestionnaire() or (member_id = current_member_id() and kind = 'famille'));

drop policy insert_expenses on expenses;
create policy insert_expenses on expenses for insert
  with check (is_gestionnaire() or (paid_by = current_member_id() and created_by = current_member_id() and not is_income));
drop policy update_expenses on expenses;
create policy update_expenses on expenses for update
  using (is_gestionnaire() or created_by = current_member_id())
  with check (is_gestionnaire() or (paid_by = current_member_id() and created_by = current_member_id() and not is_income));
