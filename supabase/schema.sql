-- National parks map: run once in a new Supabase project (SQL Editor, paste, Run).
-- Signed-in people can reach only their own map. Visitors with a share link never touch
-- the database: the `share` Edge Function reads one map for them.

create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.maps (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  title text not null default 'Our national parks' check (char_length(btrim(title)) between 1 and 60),
  share_token text unique check (share_token ~ '^[A-Za-z0-9_-]{22}$'),
  share_photos boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 30),
  color smallint not null check (color between 0 and 7),
  sort integer not null default 0,
  unique (id, map_id)
);
create index on public.people (map_id);

create table public.visited (
  map_id uuid not null references public.maps(id) on delete cascade,
  park text not null check (park ~ '^[a-z-]{2,60}$'),
  primary key (map_id, park)
);

-- m is 0 when only the year is known
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps(id) on delete cascade,
  park text not null check (park ~ '^[a-z-]{2,60}$'),
  y smallint not null check (y between 1900 and 2200),
  m smallint not null default 0 check (m between 0 and 12),
  unique (map_id, park, y, m),
  unique (id, map_id)
);

-- The paired keys guarantee that a trip and a person come from the same map
create table public.trip_people (
  map_id uuid not null,
  trip_id uuid not null,
  person_id uuid not null,
  primary key (trip_id, person_id),
  foreign key (trip_id, map_id) references public.trips (id, map_id) on delete cascade,
  foreign key (person_id, map_id) references public.people (id, map_id) on delete cascade
);
create index on public.trip_people (person_id);

create table public.photos (
  id uuid primary key,
  map_id uuid not null references public.maps(id) on delete cascade,
  park text not null check (park ~ '^[a-z-]{2,60}$'),
  added_at timestamptz not null default now()
);
create index on public.photos (map_id);

-- Limits per map, so one account can't fill the project
create function private.enforce_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform 1 from public.maps where id = new.map_id for update;
  execute format('select count(*) from public.%I where map_id = $1', tg_table_name) into n using new.map_id;
  if n >= tg_argv[0]::integer then
    raise exception 'limit reached: % allows %', tg_table_name, tg_argv[0] using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger people_limit before insert on public.people for each row execute function private.enforce_limit('8');
create trigger trips_limit before insert on public.trips for each row execute function private.enforce_limit('500');
create trigger photos_limit before insert on public.photos for each row execute function private.enforce_limit('300');

create function private.owns_map(m uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.maps where id = m and owner = auth.uid()) $$;

-- Photo files are stored as <map id>/<photo id>.jpg and <map id>/<photo id>-t.jpg
create function private.owns_photo_path(path text) returns boolean
language sql stable security definer set search_path = '' as
$$ select path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}(-t)?\.jpg$'
      and exists (select 1 from public.maps where id::text = split_part(path, '/', 1) and owner = auth.uid()) $$;
create function private.photo_room(path text) returns boolean
language sql stable security definer set search_path = '' as
$$ select count(*) < 640 from storage.objects
   where bucket_id = 'photos' and name like split_part(path, '/', 1) || '/%' $$;

alter table public.maps enable row level security;
alter table public.people enable row level security;
alter table public.visited enable row level security;
alter table public.trips enable row level security;
alter table public.trip_people enable row level security;
alter table public.photos enable row level security;

create policy own on public.maps for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy own on public.people for all to authenticated
  using (private.owns_map(map_id)) with check (private.owns_map(map_id));
create policy own on public.visited for all to authenticated
  using (private.owns_map(map_id)) with check (private.owns_map(map_id));
create policy own on public.trips for all to authenticated
  using (private.owns_map(map_id)) with check (private.owns_map(map_id));
create policy own on public.trip_people for all to authenticated
  using (private.owns_map(map_id)) with check (private.owns_map(map_id));
create policy own on public.photos for all to authenticated
  using (private.owns_map(map_id)) with check (private.owns_map(map_id));

-- New Supabase projects expose nothing by default, so say exactly who gets what
revoke all on public.maps, public.people, public.visited, public.trips, public.trip_people, public.photos from anon, authenticated;
grant select, insert, update on public.maps to authenticated;
grant select, insert, update, delete on public.people, public.visited, public.trips, public.trip_people, public.photos to authenticated;
grant select on public.maps, public.people, public.visited, public.trips, public.trip_people, public.photos to service_role;
revoke execute on function private.enforce_limit(), private.owns_map(uuid), private.owns_photo_path(text), private.photo_room(text) from public, anon, authenticated;
grant execute on function private.owns_map(uuid), private.owns_photo_path(text), private.photo_room(text) to authenticated;

-- Private photo storage: JPEG only, 5 MB a file
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg']);
create policy "own photos: see" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and private.owns_photo_path(name));
create policy "own photos: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and private.owns_photo_path(name) and private.photo_room(name));
create policy "own photos: remove" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and private.owns_photo_path(name));

-- Usernames and hashed recovery codes. Only the `account` Edge Function can reach these tables
create table public.recovery (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_-]{3,20}$'),
  code_hash text not null
);
create table public.attempts (
  kind text not null,
  at timestamptz not null default now()
);
create index on public.attempts (kind, at);
alter table public.recovery enable row level security;
alter table public.attempts enable row level security;
revoke all on public.recovery, public.attempts from anon, authenticated;
grant select, insert, update on public.recovery to service_role;
grant select, insert, delete on public.attempts to service_role;

-- True, and counted, while fewer than `most` tries of this kind were made in the past hour
create function public.allow_attempt(k text, most integer) returns boolean
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(k));
  delete from public.attempts where at < now() - interval '1 hour';
  if (select count(*) from public.attempts where kind = k) >= most then return false; end if;
  insert into public.attempts (kind) values (k);
  return true;
end $$;
revoke execute on function public.allow_attempt(text, integer) from public, anon, authenticated;
grant execute on function public.allow_attempt(text, integer) to service_role;
