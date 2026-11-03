-- Progress generations prevent stale/offline devices from restoring reset data.
-- Apply after schema-draft.sql. Reviewable SQL, not migration history.
begin;
create table public.progress_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  generation bigint not null default 0 check (generation >= 0),
  reset_at timestamptz
);
alter table public.progress_state enable row level security;
revoke all on public.progress_state from public, anon, authenticated;
grant select on public.progress_state to authenticated;
create policy progress_state_read on public.progress_state for select to authenticated
  using ((select auth.uid()) = user_id);

alter table public.attempts add column progress_generation bigint not null default 0 check (progress_generation >= 0);
alter table public.lesson_progress add column progress_generation bigint not null default 0 check (progress_generation >= 0);
alter table public.active_attempt add column progress_generation bigint not null default 0 check (progress_generation >= 0);

-- Elevation is limited to these unexposed, ownership-checked helpers. Public
-- RPC wrappers are invokers. Clients receive no write privileges on state.
create function drive_private.lock_progress(p_owner_id uuid)
returns public.progress_state language plpgsql security definer set search_path='' as $$
declare owner uuid := (select auth.uid()); state public.progress_state;
begin
  if owner is null or p_owner_id is distinct from owner then
    raise exception 'Owner mismatch' using errcode='42501';
  end if;
  insert into public.progress_state(user_id) values(owner) on conflict(user_id) do nothing;
  select * into strict state from public.progress_state s where s.user_id=owner for update;
  return state;
end $$;
revoke all on function drive_private.lock_progress(uuid) from public, anon, authenticated;
grant usage on schema drive_private to authenticated;
grant execute on function drive_private.lock_progress(uuid) to authenticated;

create function public.drive_get_progress_state()
returns setof public.progress_state language sql security invoker set search_path='' as $$
  select * from drive_private.lock_progress((select auth.uid()));
$$;
revoke all on function public.drive_get_progress_state() from public, anon, authenticated;
grant execute on function public.drive_get_progress_state() to authenticated;

-- BEFORE STATEMENT obtains the state lock before any progress row lock. The
-- per-row guard also locks/checks state, including direct inserts and upserts.
-- This gives writes/reset a consistent lock order and transaction boundary.
create function drive_private.lock_progress_statement() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform drive_private.lock_progress((select auth.uid()));
  return null;
end $$;
revoke all on function drive_private.lock_progress_statement() from public, anon, authenticated;
create function drive_private.guard_progress_generation() returns trigger
language plpgsql security definer set search_path='' as $$
declare state public.progress_state;
begin
  state := drive_private.lock_progress(new.user_id);
  if new.progress_generation is distinct from state.generation then
    raise exception 'PROGRESS_RESET' using errcode='P0001',
      detail='The submitted progress generation is no longer current. Reload cloud state and discard obsolete queued progress.';
  end if;
  return new;
end $$;
revoke all on function drive_private.guard_progress_generation() from public, anon, authenticated;
create trigger a_lock_attempt_progress before insert or update on public.attempts
  for each statement execute function drive_private.lock_progress_statement();
create trigger a_lock_lesson_progress before insert or update on public.lesson_progress
  for each statement execute function drive_private.lock_progress_statement();
create trigger a_lock_active_progress before insert or update on public.active_attempt
  for each statement execute function drive_private.lock_progress_statement();
create trigger a_guard_attempt_generation before insert or update on public.attempts
  for each row execute function drive_private.guard_progress_generation();
create trigger a_guard_lesson_generation before insert or update on public.lesson_progress
  for each row execute function drive_private.guard_progress_generation();
create trigger a_guard_active_generation before insert or update on public.active_attempt
  for each row execute function drive_private.guard_progress_generation();

create function drive_private.reset_progress(p_owner_id uuid,p_expected_generation bigint,p_confirmation text)
returns public.progress_state language plpgsql security definer set search_path='' as $$
declare state public.progress_state;
begin
  if (select auth.uid()) is null or p_owner_id is distinct from (select auth.uid()) then
    raise exception 'Owner mismatch' using errcode='42501';
  end if;
  if p_confirmation is distinct from 'RESET' then
    raise exception 'Reset confirmation must be RESET' using errcode='22023';
  end if;
  if p_expected_generation is null or p_expected_generation < 0 then
    raise exception 'Invalid expected generation' using errcode='22023';
  end if;
  state := drive_private.lock_progress(p_owner_id);
  if state.generation <> p_expected_generation then
    raise exception 'PROGRESS_RESET' using errcode='P0001';
  end if;
  update public.progress_state s set generation=s.generation+1,reset_at=clock_timestamp()
    where s.user_id=p_owner_id returning * into state;
  delete from public.attempts a where a.user_id=p_owner_id;
  delete from public.lesson_progress l where l.user_id=p_owner_id;
  delete from public.active_attempt a where a.user_id=p_owner_id;
  return state;
end $$;
revoke all on function drive_private.reset_progress(uuid,bigint,text) from public, anon, authenticated;
grant execute on function drive_private.reset_progress(uuid,bigint,text) to authenticated;
create function public.drive_reset_progress(p_owner_id uuid,p_expected_generation bigint,p_confirmation text default 'RESET')
returns setof public.progress_state language sql security invoker set search_path='' as $$
  select * from drive_private.reset_progress(p_owner_id,p_expected_generation,p_confirmation);
$$;
revoke all on function public.drive_reset_progress(uuid,bigint,text) from public, anon, authenticated;
grant execute on function public.drive_reset_progress(uuid,bigint,text) to authenticated;

-- Drop the previous signature to avoid PostgREST overload ambiguity. Legacy
-- clients omitting generation get 0 and are rejected after the first reset.
drop function public.drive_save_active(uuid,bigint,jsonb);
create function public.drive_save_active(p_owner_id uuid,p_expected_revision bigint,p_payload jsonb,p_generation bigint default 0)
returns setof public.active_attempt language plpgsql security invoker set search_path='' as $$
declare state public.progress_state; affected integer;
begin
  state := drive_private.lock_progress(p_owner_id);
  if p_generation is distinct from state.generation then
    raise exception 'PROGRESS_RESET' using errcode='P0001';
  end if;
  if p_expected_revision is null or p_expected_revision < 0 then
    raise exception 'Invalid expected revision' using errcode='22023';
  end if;
  if p_expected_revision = 0 then
    return query insert into public.active_attempt(user_id,payload,revision,progress_generation)
      values(p_owner_id,p_payload,1,p_generation) returning *;
  else
    return query update public.active_attempt a set payload=p_payload,revision=a.revision+1,progress_generation=p_generation
      where a.user_id=p_owner_id and a.revision=p_expected_revision returning a.*;
    get diagnostics affected = row_count;
    if affected = 0 then raise exception 'ACTIVE_CONFLICT' using errcode='PT409'; end if;
  end if;
end $$;
revoke all on function public.drive_save_active(uuid,bigint,jsonb,bigint) from public, anon, authenticated;
grant execute on function public.drive_save_active(uuid,bigint,jsonb,bigint) to authenticated;
commit;
