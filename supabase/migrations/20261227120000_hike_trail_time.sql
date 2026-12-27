-- Trail running time given by someone who ran the hike; when null, the app estimates it.
alter table hikes add column trail_min int check (trail_min > 0);

create or replace function public_hikes(token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'hikes', coalesce((select json_agg(json_build_object(
        'id', h.id, 'name', h.name, 'description', h.description, 'warning', h.warning, 'distance_m', h.distance_m, 'climb_m', h.climb_m,
        'duration_min', h.duration_min, 'trail_min', h.trail_min, 'path_percent', h.path_percent, 'track', h.track, 'position', h.position)
        order by h.position, h.name) from hikes h), '[]'::json),
    'paths', coalesce((select json_agg(p.line) from hike_paths p), '[]'::json))
  from guide_settings s
  where s.share_token is not null and s.share_token = token
$$;
