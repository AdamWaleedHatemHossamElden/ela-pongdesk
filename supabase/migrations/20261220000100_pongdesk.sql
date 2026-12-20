-- One ELA workspace. Only the database administrator grants organiser access.
begin;
create table public.pong_organisers (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.pong_events (
  id uuid primary key,
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  payload jsonb not null check (
    (payload->>'version' = '1' and jsonb_typeof(payload->'names') = 'array'
      and jsonb_typeof(payload->'actions') = 'array' and payload ? 'seeds'
      and (payload->>'date') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') is true
  )
);
create index pong_updated on public.pong_events(updated_at desc);

-- Keep the last 20 previous snapshots per tournament for admin recovery.
create schema if not exists pong_private;
revoke all on schema pong_private from public, anon, authenticated;
create table pong_private.revisions (
  id uuid not null, revision integer not null,
  updated_at timestamptz not null, payload jsonb not null, primary key(id,revision)
);
alter table pong_private.revisions enable row level security;
revoke all on pong_private.revisions from public, anon, authenticated;
create function pong_private.save_revision() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into pong_private.revisions values(old.id,old.revision,old.updated_at,old.payload);
  delete from pong_private.revisions where id = old.id and revision <= old.revision - 20;
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function pong_private.save_revision() from public, anon, authenticated;
create trigger pong_event_revision before update on public.pong_events
for each row execute function pong_private.save_revision();

alter table public.pong_organisers enable row level security;
alter table public.pong_events enable row level security;
revoke all on public.pong_events, public.pong_organisers from public, anon, authenticated;
grant select on public.pong_organisers to authenticated;
grant select, insert(id,payload), update(payload) on public.pong_events to authenticated;
create policy self_membership on public.pong_organisers for select to authenticated
  using (user_id = (select auth.uid()));
create policy ela_organisers on public.pong_events for all to authenticated
  using (exists (select 1 from public.pong_organisers where user_id = (select auth.uid())))
  with check (exists (select 1 from public.pong_organisers where user_id = (select auth.uid())));
commit;
