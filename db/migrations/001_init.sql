-- Everything lives in the "fc" schema, so it never collides with other tables
-- in the same database (including those of the first version of this app).

create table fc.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  email_verified_at timestamptz,
  password_hash text,
  google_sub text unique,
  username text unique,
  name text not null default '',
  headline text not null default '',
  bio text not null default '',
  color text not null default 'sun',
  is_public boolean not null default false,
  avatar_id uuid unique,
  adult_confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create table fc.avatars (
  id uuid primary key,
  user_id uuid not null unique references fc.users(id) on delete cascade,
  mime text not null,
  data bytea not null
);

create table fc.sessions (
  token_hash text primary key,
  user_id uuid not null references fc.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index on fc.sessions (user_id);

create table fc.email_tokens (
  token_hash text primary key,
  user_id uuid not null references fc.users(id) on delete cascade,
  purpose text not null check (purpose in ('reset', 'verify')),
  expires_at timestamptz not null
);
create index on fc.email_tokens (user_id);

create table fc.links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references fc.users(id) on delete cascade,
  platform text not null,
  value text not null,
  visibility text not null default 'circles' check (visibility in ('public', 'circles', 'connections')),
  position int not null
);
create index on fc.links (user_id, position);

-- Face templates: encrypted numbers, never photos.
create table fc.faces (
  user_id uuid primary key references fc.users(id) on delete cascade,
  data bytea not null,
  consented_at timestamptz not null default now()
);

create table fc.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  emoji text not null,
  color text not null,
  invite_code text not null unique,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create table fc.members (
  circle_id uuid not null references fc.circles(id) on delete cascade,
  user_id uuid not null references fc.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  recognisable boolean not null default true,
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index on fc.members (user_id);
create unique index one_owner_per_circle on fc.members (circle_id) where role = 'owner';

create table fc.connections (
  requester_id uuid not null references fc.users(id) on delete cascade,
  addressee_id uuid not null references fc.users(id) on delete cascade,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
create unique index one_connection_per_pair on fc.connections
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index on fc.connections (addressee_id);

create table fc.notes (
  owner_id uuid not null references fc.users(id) on delete cascade,
  subject_id uuid not null references fc.users(id) on delete cascade,
  body text not null,
  updated_at timestamptz not null default now(),
  primary key (owner_id, subject_id)
);

create table fc.blocks (
  blocker_id uuid not null references fc.users(id) on delete cascade,
  blocked_id uuid not null references fc.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
create index on fc.blocks (blocked_id);

-- Who recognised whom, latest time only. Visible to both people.
create table fc.recognitions (
  scanner_id uuid not null references fc.users(id) on delete cascade,
  subject_id uuid not null references fc.users(id) on delete cascade,
  circle_id uuid references fc.circles(id) on delete set null,
  last_at timestamptz not null default now(),
  primary key (scanner_id, subject_id)
);
create index on fc.recognitions (subject_id);

create table fc.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references fc.users(id) on delete cascade,
  actor_id uuid not null references fc.users(id) on delete cascade,
  type text not null check (type in ('recognised', 'request', 'accepted', 'joined')),
  circle_id uuid references fc.circles(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on fc.notifications (user_id, created_at desc);

create table fc.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 1
);
