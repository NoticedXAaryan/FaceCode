-- A moment: people from a circle were together on a day. No picture is stored.
create table fc.moments (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid references fc.circles(id) on delete set null,
  taken_by uuid references fc.users(id) on delete set null,
  day date not null,
  caption text not null default '',
  created_at timestamptz not null default now()
);
create index on fc.moments (circle_id, day);

-- confirmed_at is set at once for people recognised in the selfie. People added
-- by hand have to agree first, and don't count until they do.
create table fc.moment_people (
  moment_id uuid not null references fc.moments(id) on delete cascade,
  user_id uuid not null references fc.users(id) on delete cascade,
  confirmed_at timestamptz,
  primary key (moment_id, user_id)
);
create index on fc.moment_people (user_id);

alter table fc.notifications add column moment_id uuid references fc.moments(id) on delete cascade;
alter table fc.notifications drop constraint notifications_type_check;
alter table fc.notifications add constraint notifications_type_check
  check (type in ('recognised', 'request', 'accepted', 'joined', 'moment', 'added', 'wave'));
