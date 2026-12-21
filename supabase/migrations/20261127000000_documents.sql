-- Documents: the managers' paperwork (property tax, insurance, invoices, contracts).
-- Private by default; a manager can share one with every member.

create type document_visibility as enum ('gestionnaires', 'tous');

create table documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  category text not null default 'autre',
  doc_date date not null default current_date,
  note text not null default '',
  visibility document_visibility not null default 'gestionnaires',
  expense_id uuid references expenses (id) on delete set null,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0,
  created_by uuid references members (id) on delete set null,
  created_at timestamptz not null default now()
);
create index documents_date on documents (doc_date desc);

create function can_read_document(vis document_visibility) returns boolean
language sql stable security definer set search_path = public as $$
  select is_gestionnaire() or (vis = 'tous' and current_member_id() is not null)
$$;

alter table documents enable row level security;
create policy read_documents on documents for select using (can_read_document(visibility));
create policy write_documents on documents for all using (is_gestionnaire()) with check (is_gestionnaire());

grant select, insert, update, delete on documents to authenticated;
grant execute on function can_read_document to authenticated;

-- Files live in a private bucket, at '<document id>/<file name>'.
insert into storage.buckets (id, name, public, file_size_limit)
values ('documents', 'documents', false, 20971520)
on conflict (id) do nothing;

create policy documents_files_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and exists (
    select 1 from public.documents d where d.storage_path = name and public.can_read_document(d.visibility)));
create policy documents_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and public.is_gestionnaire());
create policy documents_files_update on storage.objects for update to authenticated
  using (bucket_id = 'documents' and public.is_gestionnaire());
create policy documents_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and public.is_gestionnaire());
