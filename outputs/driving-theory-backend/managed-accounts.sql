-- Dedicated Drive project: accounts must be created by the server admin API.
begin;
create function drive_private.require_managed_account()
returns trigger language plpgsql set search_path = '' as $$
declare candidate auth.users;
begin
  -- GoTrue finishes app_metadata later in the same transaction.
  select * into candidate from auth.users where id=new.id;
  if not found then return null; end if;
  if candidate.raw_app_meta_data->>'drive_managed' is distinct from 'true'
     or coalesce(candidate.raw_app_meta_data->>'drive_role', '') not in ('student', 'admin')
     or coalesce(candidate.raw_app_meta_data->>'drive_username', '') !~ '^[A-Za-z][A-Za-z0-9_-]{2,31}$'
     or lower(candidate.email) is distinct from lower(candidate.raw_app_meta_data->>'drive_username') || '@students.drive-theory.invalid'
  then raise exception 'Accounts are created by the Drive administrator' using errcode = '42501'; end if;
  return null;
end;
$$;
revoke all on function drive_private.require_managed_account() from public, anon, authenticated;
grant usage on schema drive_private to supabase_auth_admin;
grant execute on function drive_private.require_managed_account() to supabase_auth_admin;
create constraint trigger drive_managed_accounts after insert on auth.users
deferrable initially deferred
for each row execute function drive_private.require_managed_account();
commit;
