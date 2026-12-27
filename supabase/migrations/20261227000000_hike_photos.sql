-- A photo of the album can belong to a hike. Same rights as any photo: members only, never guests.
alter table photos add column hike_id uuid references hikes (id) on delete set null;
create index photos_hike on photos (hike_id) where hike_id is not null;
