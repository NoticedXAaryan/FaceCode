-- Lets face data be erased for people who stopped using FaceCode.
alter table fc.users add column last_seen_at timestamptz not null default now();
