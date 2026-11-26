-- Guide entries can be flagged as important (shown highlighted: "ATTENTION…").
alter table guide_items add column important boolean not null default false;

create or replace function public_guide(token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'intro', s.intro, 'address', s.address, 'latitude', s.latitude, 'longitude', s.longitude, 'access', s.access,
    'items', coalesce((select json_agg(json_build_object(
        'id', i.id, 'kind', i.kind, 'category', i.category, 'title', i.title, 'body', i.body, 'url', i.url,
        'position', i.position, 'important', i.important)
        order by i.kind, i.position, i.title) from guide_items i), '[]'::json))
  from guide_settings s
  where s.share_token is not null and s.share_token = token
$$;
revoke execute on function public_guide from public;
grant execute on function public_guide to anon, authenticated;
