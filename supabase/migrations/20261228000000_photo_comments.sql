-- Comments on the album's photos. Every member reads and comments;
-- each one removes their own comments, managers any. No editing: remove and write again.

create table photo_comments (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references photos (id) on delete cascade,
  member_id uuid references members (id) on delete set null,
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index photo_comments_photo on photo_comments (photo_id, created_at);

alter table photo_comments enable row level security;
create policy read_photo_comments on photo_comments for select to authenticated using (current_member_id() is not null);
create policy insert_photo_comments on photo_comments for insert to authenticated
  with check (member_id = current_member_id());
create policy delete_photo_comments on photo_comments for delete to authenticated
  using (member_id = current_member_id() or is_gestionnaire());

revoke all on photo_comments from anon, authenticated;
grant select, insert, delete on photo_comments to authenticated;
