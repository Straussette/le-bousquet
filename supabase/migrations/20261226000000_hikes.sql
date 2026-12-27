-- Hikes from the house: loops with their GPS track, and the paths the family has actually walked.
-- Read by members, and by guests through the guide's secret link. Loaded by a script kept out of
-- the repository: nobody writes from the app, so there is no write policy.

create table hikes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  warning text not null default '', -- a danger to read before leaving, shown highlighted
  distance_m int not null check (distance_m > 0),
  climb_m int not null check (climb_m >= 0),
  duration_min int not null check (duration_min > 0),
  path_percent int not null check (path_percent between 0 and 100), -- share off tarmac roads
  track jsonb not null check (jsonb_typeof(track) = 'array' and jsonb_array_length(track) > 1), -- [[lat, lon, elevation], …]
  position int not null default 0
);

create table hike_paths (
  id uuid primary key default gen_random_uuid(),
  line jsonb not null check (jsonb_typeof(line) = 'array' and jsonb_array_length(line) > 1) -- [[lat, lon], …]
);

alter table hikes enable row level security;
alter table hike_paths enable row level security;
create policy read_hikes on hikes for select using (current_member_id() is not null);
create policy read_hike_paths on hike_paths for select using (current_member_id() is not null);
revoke all on hikes, hike_paths from anon, authenticated;
grant select on hikes, hike_paths to authenticated;

-- For guests: same key as public_guide, so turning the link off closes both.
create function public_hikes(token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'hikes', coalesce((select json_agg(json_build_object(
        'id', h.id, 'name', h.name, 'description', h.description, 'warning', h.warning, 'distance_m', h.distance_m, 'climb_m', h.climb_m,
        'duration_min', h.duration_min, 'path_percent', h.path_percent, 'track', h.track, 'position', h.position)
        order by h.position, h.name) from hikes h), '[]'::json),
    'paths', coalesce((select json_agg(p.line) from hike_paths p), '[]'::json))
  from guide_settings s
  where s.share_token is not null and s.share_token = token
$$;
revoke execute on function public_hikes(uuid) from public;
grant execute on function public_hikes(uuid) to anon, authenticated;
