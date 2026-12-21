-- The guide also serves the family: entries for members only (Wi-Fi, codes, inside tips),
-- and richer tips (phone, address). Who added an entry (created_by) stays for members only. Guests never get family-only entries.

alter table guide_items
  add column family_only boolean not null default false,
  add column phone text not null default '',
  add column address text not null default '';

create or replace function public_guide(token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'intro', s.intro, 'address', s.address, 'latitude', s.latitude, 'longitude', s.longitude, 'access', s.access,
    'items', coalesce((select json_agg(json_build_object(
        'id', i.id, 'kind', i.kind, 'category', i.category, 'title', i.title, 'body', i.body, 'url', i.url,
        'position', i.position, 'important', i.important, 'phone', i.phone, 'address', i.address)
        order by i.kind, i.position, i.title) from guide_items i where not i.family_only), '[]'::json))
  from guide_settings s
  where s.share_token is not null and s.share_token = token
$$;
revoke execute on function public_guide(uuid) from public;
grant execute on function public_guide(uuid) to anon, authenticated;
