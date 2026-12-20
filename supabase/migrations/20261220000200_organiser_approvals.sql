-- An administrator may pre-approve an email before its Auth account exists.
-- Only a confirmed, matching email can use the approval, and only once.
begin;
create table pong_private.organiser_approvals (
  email text primary key check (email=lower(trim(email))),
  claimed_at timestamptz
);
alter table pong_private.organiser_approvals enable row level security;
revoke all on pong_private.organiser_approvals from public, anon, authenticated;

create function pong_private.approve_organiser() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update pong_private.organiser_approvals set claimed_at = now()
    where email = lower(new.email) and claimed_at is null;
  if found then
    insert into public.pong_organisers(user_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function pong_private.approve_organiser() from public, anon, authenticated;
create trigger pong_organiser_confirmation
after insert or update of email_confirmed_at on auth.users
for each row when (new.email_confirmed_at is not null and new.email is not null)
execute function pong_private.approve_organiser();
commit;
