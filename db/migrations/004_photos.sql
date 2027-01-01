-- Photos people drop into a circle. The pictures are in private file storage; this is who gets what.

-- Where new photos go unless the person adding them says otherwise. Owners and admins choose.
alter table fc.circles
  add column photos_people text not null default 'people' check (photos_people in ('people', 'everyone')),
  add column photos_unknown text not null default 'ask' check (photos_unknown in ('ask', 'people')),
  add column photos_empty text not null default 'everyone' check (photos_empty in ('everyone', 'me'));

create table fc.photos (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references fc.circles(id) on delete cascade,
  uploader_id uuid not null references fc.users(id) on delete cascade,
  hash text not null,
  -- 'people': whoever is in it. 'everyone': the whole circle. 'me': only the person who added it.
  audience text not null check (audience in ('people', 'everyone', 'me')),
  -- Waiting for the person who added it to say who gets it.
  asking boolean not null default false,
  -- From the camera, without a time zone. Null when the file doesn't say.
  taken_at timestamp,
  width int not null,
  height int not null,
  quality real not null default 0,
  look text not null default '',
  -- Nobody else sees a photo until its small version has arrived. The original follows.
  ready_at timestamptz,
  original_bytes int,
  created_at timestamptz not null default now(),
  unique (circle_id, uploader_id, hash)
);
create index on fc.photos (circle_id, created_at);
create index on fc.photos (uploader_id);

create table fc.photo_people (
  photo_id uuid not null references fc.photos(id) on delete cascade,
  user_id uuid not null references fc.users(id) on delete cascade,
  by_hand boolean not null default false,
  -- "That's not me." Kept so the same face isn't matched to them again.
  denied boolean not null default false,
  -- How good they look in it: eyes open, facing the camera, in focus. 0 to 1.
  score real not null default 0,
  primary key (photo_id, user_id)
);
create index on fc.photo_people (user_id);

-- Faces nobody has claimed yet, encrypted, so someone who joins later still gets their photos.
-- They go when the photo does, and sooner if they're matched.
create table fc.photo_faces (
  id uuid primary key,
  photo_id uuid not null references fc.photos(id) on delete cascade,
  -- Null when the face was too small or turned away to read. Nobody can be matched to it.
  data bytea,
  score real not null default 0
);
create index on fc.photo_faces (photo_id);

-- Someone in it took it down. The same file can't be added to that circle again.
create table fc.photo_removals (
  circle_id uuid not null references fc.circles(id) on delete cascade,
  hash text not null,
  created_at timestamptz not null default now(),
  primary key (circle_id, hash)
);

-- Files to delete from storage. Filled by a trigger, so a photo that goes with its
-- circle or its owner's account is cleaned up as well.
create table fc.photo_trash (photo_id uuid primary key, created_at timestamptz not null default now(), erased_at timestamptz);
create function fc.trash_photo() returns trigger language plpgsql as $$
begin
  insert into fc.photo_trash (photo_id) values (old.id) on conflict do nothing;
  return old;
end $$;
create trigger trash_photo after delete on fc.photos for each row execute function fc.trash_photo();

-- Two people recognised in one photo were together on the day it was taken. Outlives the photo.
create table fc.photo_days (
  a uuid not null references fc.users(id) on delete cascade,
  b uuid not null references fc.users(id) on delete cascade,
  day date not null,
  circle_id uuid references fc.circles(id) on delete set null,
  primary key (a, b, day),
  check (a < b)
);
create index on fc.photo_days (b);
create index on fc.photo_days (circle_id, day);

-- "Ana added 23 photos of you" is one line, however many arrive.
alter table fc.notifications add column count int not null default 1;
alter table fc.notifications drop constraint notifications_type_check;
alter table fc.notifications add constraint notifications_type_check
  check (type in ('recognised', 'request', 'accepted', 'joined', 'moment', 'added', 'wave', 'photos', 'album'));
create unique index one_photo_line on fc.notifications (user_id, actor_id, circle_id, type)
  where read_at is null and type in ('photos', 'album');
