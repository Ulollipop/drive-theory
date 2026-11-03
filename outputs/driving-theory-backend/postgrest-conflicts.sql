-- Avoid PostgREST14 serialization-retry loops for expected application conflicts.
create or replace function drive_private.reset_progress(p_owner_id uuid,p_expected_generation bigint,p_confirmation text)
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

create or replace function public.drive_save_active(p_owner_id uuid,p_expected_revision bigint,p_payload jsonb,p_generation bigint default 0)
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

create or replace function drive_private.guard_attempt_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare verified record;
begin
  if (select auth.uid()) is null or new.user_id is distinct from (select auth.uid()) then raise exception 'Owner mismatch' using errcode='42501'; end if;
  if tg_table_name = 'attempts' then
    if tg_op <> 'INSERT' then raise exception 'Completed attempts are immutable' using errcode='42501'; end if;
    select * into verified from drive_private.validate_payload(new.payload,true);
    if new.attempt_id is distinct from verified.clean->>'id' then raise exception 'Attempt ID mismatch' using errcode='22023'; end if;
    new.payload := verified.clean;
    new.correct_count := verified.correct_count; new.incorrect_count := verified.incorrect_count;
    new.skipped_count := verified.skipped_count; new.total_count := verified.total_count;
  else
    if tg_op = 'UPDATE' and (new.user_id <> old.user_id or new.revision <> old.revision + 1) then raise exception 'Invalid active revision' using errcode='PT409'; end if;
    if tg_op = 'INSERT' and new.revision <> 1 then raise exception 'First active revision must be one' using errcode='PT409'; end if;
    if new.payload is not null then
      select * into verified from drive_private.validate_payload(new.payload,false);
      new.payload := verified.clean;
    end if;
    new.updated_at := clock_timestamp();
  end if;
  return new;
end $$;
