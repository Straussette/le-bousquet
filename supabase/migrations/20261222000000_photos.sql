-- Souvenirs: the family photo album. Every member reads and adds;
-- each one edits or removes their own photos, managers any.

create table photos (
  id uuid primary key default gen_random_uuid(),
  caption text not null default '',
  taken_on date not null,
  width int not null check (width > 0),
  height int not null check (height > 0),
  size_bytes bigint not null default 0,
  created_by uuid references members (id) on delete set null,
  created_at timestamptz not null default now()
);
create index photos_taken_on on photos (taken_on desc);

alter table photos enable row level security;
create policy read_photos on photos for select to authenticated using (current_member_id() is not null);
create policy insert_photos on photos for insert to authenticated
  with check (created_by = current_member_id());
create policy update_photos on photos for update to authenticated
  using (created_by = current_member_id() or is_gestionnaire())
  with check (created_by = current_member_id() or is_gestionnaire());
create policy delete_photos on photos for delete to authenticated
  using (created_by = current_member_id() or is_gestionnaire());

revoke all on photos from anon;
grant select, insert, update, delete on photos to authenticated;

-- The photo id is the first folder of a file's path: '<photo id>/photo.jpg', '<photo id>/thumb.jpg'.
create function photo_id_of(path text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(path, '/', 1) ~ '^[0-9a-f-]{36}$' then split_part(path, '/', 1)::uuid end
$$;
revoke execute on function photo_id_of(text) from public, anon;
grant execute on function photo_id_of(text) to authenticated;

-- Photos are shrunk in the browser before upload: JPEG only, 5 MB at most.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy photos_files_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.current_member_id() is not null);
create policy photos_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and exists (
    select 1 from public.photos p where p.id = public.photo_id_of(name) and p.created_by = public.current_member_id()));
create policy photos_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and exists (
    select 1 from public.photos p where p.id = public.photo_id_of(name)
      and (p.created_by = public.current_member_id() or public.is_gestionnaire())));
