-- Guest guide: what a guest without an account needs (map, practical info, recommendations).
-- Members write it; it is published through a secret link that managers can change or turn off.

create table guide_settings (
  id boolean primary key default true check (id),
  intro text not null default '',
  address text not null default '',
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  access text not null default '',
  share_token uuid unique,
  updated_at timestamptz not null default now()
);
insert into guide_settings default values;

create type guide_item_kind as enum ('info', 'reco');

create table guide_items (
  id uuid primary key default gen_random_uuid(),
  kind guide_item_kind not null,
  category text not null default 'autre',
  title text not null check (length(trim(title)) > 0),
  body text not null default '',
  url text not null default '' check (url = '' or url ~* '^https?://'),
  position int not null default 0,
  created_by uuid references members (id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table guide_settings enable row level security;
alter table guide_items enable row level security;

create policy read_guide_settings on guide_settings for select using (current_member_id() is not null);
-- Members edit the content; only managers change the share link (checked by trigger below).
create policy write_guide_settings on guide_settings for update
  using (current_member_id() is not null) with check (current_member_id() is not null);
create policy read_guide_items on guide_items for select using (current_member_id() is not null);
create policy write_guide_items on guide_items for all
  using (current_member_id() is not null) with check (current_member_id() is not null);

create function guard_guide_share_token() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.share_token is distinct from old.share_token and not is_gestionnaire() then
    raise exception 'Seuls les gestionnaires changent le lien du livret.' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger guide_share_token_guard before update on guide_settings
for each row execute function guard_guide_share_token();

grant select, update on guide_settings to authenticated;
grant select, insert, update, delete on guide_items to authenticated;

-- The only door for guests: the guide's content, for the current secret link only.
create function public_guide(token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'intro', s.intro, 'address', s.address, 'latitude', s.latitude, 'longitude', s.longitude, 'access', s.access,
    'items', coalesce((select json_agg(json_build_object(
        'id', i.id, 'kind', i.kind, 'category', i.category, 'title', i.title, 'body', i.body, 'url', i.url, 'position', i.position)
        order by i.kind, i.position, i.title) from guide_items i), '[]'::json))
  from guide_settings s
  where s.share_token is not null and s.share_token = token
$$;
revoke execute on function public_guide from public;
grant execute on function public_guide to anon, authenticated;
