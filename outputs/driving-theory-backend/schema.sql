-- Draft schema for a NEW dedicated Drive project. Not applied to any service.
-- This is a reviewable SQL draft, not a generated migration/history entry.
begin;

create schema if not exists drive_private;
revoke all on schema drive_private from public, anon, authenticated;

create table drive_private.question_keys (
  bank_version text not null,
  question_id text not null check (question_id ~ '^[0-9]+-shablon:[0-9]+$'),
  test_id text not null check (test_id ~ '^[0-9]+-shablon$'),
  option_count integer not null check (option_count between 2 and 20),
  correct_option integer not null check (correct_option >= 0 and correct_option < option_count),
  primary key (bank_version, question_id)
);
alter table drive_private.question_keys enable row level security;
revoke all on drive_private.question_keys from public, anon, authenticated;

create table drive_private.lesson_steps (
  lesson_id text not null,
  content_version text not null,
  step_id text not null,
  primary key (lesson_id, content_version, step_id)
);
alter table drive_private.lesson_steps enable row level security;
revoke all on drive_private.lesson_steps from public, anon, authenticated;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  preferred_language text not null default 'en' check (preferred_language in ('en','ru','uz','en-ru','en-uz')),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create table public.attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  attempt_id text not null check (attempt_id ~ '^[a-zA-Z0-9.:-]{1,100}$'),
  payload jsonb not null,
  correct_count integer not null default 0,
  incorrect_count integer not null default 0,
  skipped_count integer not null default 0,
  total_count integer not null default 0,
  finished_at bigint generated always as ((payload->>'finishedAt')::bigint) stored,
  created_at timestamptz not null default clock_timestamp(),
  primary key (user_id, attempt_id),
  check (correct_count + incorrect_count + skipped_count = total_count)
);
create index attempts_owner_date on public.attempts(user_id, finished_at desc, attempt_id);
create table public.lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null check (lesson_id ~ '^[a-zA-Z0-9.:-]{1,100}$'),
  content_version text not null check (content_version ~ '^[a-zA-Z0-9.-]{1,40}$'),
  completed_step_ids text[] not null default '{}',
  started_at bigint,
  updated_at bigint not null default ((extract(epoch from clock_timestamp()) * 1000)::bigint),
  completed_at bigint,
  primary key (user_id, lesson_id, content_version)
);
create table public.active_attempt (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb,
  revision bigint not null check (revision > 0),
  updated_at timestamptz not null default clock_timestamp()
);

alter table public.profiles enable row level security;
alter table public.attempts enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.active_attempt enable row level security;
revoke all on public.profiles, public.attempts, public.lesson_progress, public.active_attempt from public, anon, authenticated;
grant select, insert, update on public.profiles, public.lesson_progress, public.active_attempt to authenticated;
grant select, insert on public.attempts to authenticated;

-- No anonymous access, cross-user visibility, private-history deletion or attempt edits.
create policy profile_read on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy profile_insert on public.profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy profile_update on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy attempt_read on public.attempts for select to authenticated using ((select auth.uid()) = user_id);
create policy attempt_insert on public.attempts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy lesson_read on public.lesson_progress for select to authenticated using ((select auth.uid()) = user_id);
create policy lesson_insert on public.lesson_progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy lesson_update on public.lesson_progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy active_read on public.active_attempt for select to authenticated using ((select auth.uid()) = user_id);
create policy active_insert on public.active_attempt for insert to authenticated with check ((select auth.uid()) = user_id);
create policy active_update on public.active_attempt for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Internal validator is not a public RPC. It executes only through an owned-row
-- trigger, so private bank keys are unavailable to Data API clients.
create function drive_private.validate_payload(p jsonb, completed boolean)
returns table(clean jsonb, correct_count integer, incorrect_count integer, skipped_count integer, total_count integer)
language plpgsql security invoker set search_path = '' as $$
declare
  q jsonb; a jsonb; qid text; answer integer; key_row drive_private.question_keys%rowtype;
  ids text[] := '{}'; idx integer; version text; kind text; source_id text;
  started bigint; finished bigint; size integer; deadline bigint; current_index integer;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'Attempt payload must be an object' using errcode='22023'; end if;
  if not coalesce((p->>'id') ~ '^[a-zA-Z0-9.:-]{1,100}$', false)
     or not coalesce((p->>'bankVersion') ~ '^[a-zA-Z0-9.-]{1,40}$', false)
     or not coalesce((p->>'sourceId') ~ '^[a-zA-Z0-9.:-]{1,100}$', false)
     or not coalesce((p->>'testId') ~ '^[a-zA-Z0-9.:-]{1,100}$', false)
     or not coalesce(p->>'mode' in ('learn','exam'), false)
     or not coalesce(p->>'lang' in ('en','ru','uz','en-ru','en-uz'), false)
     or not coalesce(p->>'kind' in ('test','mistakes','lesson','personalized'), false) then
    raise exception 'Invalid attempt metadata' using errcode='22023';
  end if;
  if jsonb_typeof(p->'qids') is distinct from 'array' or jsonb_typeof(p->'answers') is distinct from 'array' then
    raise exception 'Question and answer arrays are required' using errcode='22023';
  end if;
  size := jsonb_array_length(p->'qids');
  if size < 1 or size > 1127 or jsonb_array_length(p->'answers') <> size then
    raise exception 'Invalid question/answer array length' using errcode='22023';
  end if;
  if jsonb_typeof(p->'startedAt') is distinct from 'number' or not coalesce((p->>'startedAt') ~ '^[0-9]{1,16}$', false) then
    raise exception 'Invalid start time' using errcode='22023';
  end if;
  started := (p->>'startedAt')::bigint;
  if started <= 0 or started > (extract(epoch from clock_timestamp()) * 1000)::bigint + 300000 then
    raise exception 'Start time is in the future or invalid' using errcode='22023';
  end if;
  version := p->>'bankVersion'; kind := p->>'kind'; source_id := p->>'sourceId';
  correct_count := 0; incorrect_count := 0; skipped_count := 0; total_count := size;
  for idx in 0..size-1 loop
    q := p->'qids'->idx; a := p->'answers'->idx;
    if jsonb_typeof(q) is distinct from 'string' then raise exception 'Invalid question ID' using errcode='22023'; end if;
    qid := q #>> '{}';
    if qid = any(ids) then raise exception 'Duplicate question ID' using errcode='22023'; end if;
    ids := array_append(ids, qid);
    select * into key_row from drive_private.question_keys k where k.bank_version = version and k.question_id = qid;
    if not found then raise exception 'Unknown question ID or bank version' using errcode='22023'; end if;
    if kind = 'test' and key_row.test_id <> source_id then raise exception 'Question does not belong to this test' using errcode='22023'; end if;
    if jsonb_typeof(a) = 'null' then skipped_count := skipped_count + 1;
    else
      if jsonb_typeof(a) is distinct from 'number' or not coalesce((a #>> '{}') ~ '^[0-9]{1,2}$', false) then raise exception 'Invalid answer index' using errcode='22023'; end if;
      answer := (a #>> '{}')::integer;
      if answer >= key_row.option_count then raise exception 'Answer index outside question options' using errcode='22023'; end if;
      if answer = key_row.correct_option then correct_count := correct_count + 1; else incorrect_count := incorrect_count + 1; end if;
    end if;
  end loop;
  if kind = 'test' and size <> (select count(*) from drive_private.question_keys k where k.bank_version = version and k.test_id = source_id) then
    raise exception 'Original test must contain every question exactly once' using errcode='22023';
  end if;
  clean := jsonb_build_object('id',p->>'id','kind',kind,'sourceId',source_id,'testId',p->>'testId',
    'bankVersion',version,'mode',p->>'mode','lang',p->>'lang','qids',p->'qids','answers',p->'answers','startedAt',started);
  if completed then
    if jsonb_typeof(p->'finishedAt') is distinct from 'number' or not coalesce((p->>'finishedAt') ~ '^[0-9]{1,16}$', false) then raise exception 'Invalid completion time' using errcode='22023'; end if;
    finished := (p->>'finishedAt')::bigint;
    if finished < started or finished > (extract(epoch from clock_timestamp()) * 1000)::bigint + 300000 then raise exception 'Invalid completion time' using errcode='22023'; end if;
    clean := clean || jsonb_build_object('finishedAt',finished,'expired',coalesce(p->'expired' = 'true'::jsonb,false));
  else
    if jsonb_typeof(p->'current') is distinct from 'number' or not coalesce((p->>'current') ~ '^[0-9]{1,4}$', false) then raise exception 'Invalid current question' using errcode='22023'; end if;
    current_index := (p->>'current')::integer;
    if current_index < 0 or current_index >= size then raise exception 'Invalid current question' using errcode='22023'; end if;
    if jsonb_typeof(p->'deadline') = 'null' and p->>'mode' = 'learn' then deadline := null;
    elsif jsonb_typeof(p->'deadline') = 'number' and (p->>'deadline') ~ '^[0-9]{1,16}$' and p->>'mode' = 'exam' then
      deadline := (p->>'deadline')::bigint;
      if deadline <> started + 1500000 then raise exception 'Timed tests use a 25-minute deadline' using errcode='22023'; end if;
    else raise exception 'Invalid deadline for this mode' using errcode='22023';
    end if;
    clean := clean || jsonb_build_object('current',current_index,'deadline',deadline);
  end if;
  return next;
end $$;
revoke all on function drive_private.validate_payload(jsonb,boolean) from public, anon, authenticated;

-- Privilege elevation is required only for the private key lookup. Both trigger
-- entrypoints explicitly require auth.uid ownership; neither is an exposed RPC.
create function drive_private.guard_attempt_row() returns trigger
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
revoke all on function drive_private.guard_attempt_row() from public, anon, authenticated;
create trigger guard_attempts before insert or update on public.attempts for each row execute function drive_private.guard_attempt_row();
create trigger guard_active before insert or update on public.active_attempt for each row execute function drive_private.guard_attempt_row();

create function drive_private.guard_lesson_progress() returns trigger
language plpgsql security definer set search_path = '' as $$
declare required integer; completed integer; stamp bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if (select auth.uid()) is null or new.user_id is distinct from (select auth.uid()) then raise exception 'Owner mismatch' using errcode='42501'; end if;
  if tg_op = 'UPDATE' and (new.user_id <> old.user_id or new.lesson_id <> old.lesson_id or new.content_version <> old.content_version) then raise exception 'Lesson identity is immutable' using errcode='42501'; end if;
  select count(*) into required from drive_private.lesson_steps s where s.lesson_id = new.lesson_id and s.content_version = new.content_version;
  if required = 0 then raise exception 'This lesson version is not published' using errcode='22023'; end if;
  if new.completed_step_ids is null or cardinality(new.completed_step_ids) > 500 or exists (
    select 1 from unnest(new.completed_step_ids) id where id is null or not exists (
      select 1 from drive_private.lesson_steps s where s.lesson_id = new.lesson_id and s.content_version = new.content_version and s.step_id = id
    )
  ) then raise exception 'Unknown lesson step' using errcode='22023'; end if;
  if tg_op = 'UPDATE' then
    new.completed_step_ids := array(select distinct id from unnest(old.completed_step_ids || new.completed_step_ids) id order by id);
    new.started_at := least(old.started_at,coalesce(new.started_at,stamp));
  else
    new.completed_step_ids := array(select distinct id from unnest(new.completed_step_ids) id order by id);
    new.started_at := coalesce(new.started_at,stamp);
  end if;
  if new.started_at <= 0 or new.started_at > stamp + 300000 then raise exception 'Invalid lesson start time' using errcode='22023'; end if;
  completed := cardinality(new.completed_step_ids);
  new.updated_at := stamp;
  if completed = required then
    new.completed_at := case when tg_op = 'UPDATE' then coalesce(old.completed_at,stamp) else stamp end;
  else new.completed_at := null;
  end if;
  return new;
end $$;
revoke all on function drive_private.guard_lesson_progress() from public, anon, authenticated;
create trigger guard_lessons before insert or update on public.lesson_progress for each row execute function drive_private.guard_lesson_progress();

create function drive_private.touch_profile() returns trigger language plpgsql security invoker set search_path='' as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
revoke all on function drive_private.touch_profile() from public, anon, authenticated;
create trigger touch_profile before update on public.profiles for each row execute function drive_private.touch_profile();

-- Public RPC uses caller privileges and ownership RLS. Tombstones preserve the
-- revision after clearing a test, preventing stale devices from resurrecting it.
create function public.drive_save_active(p_owner_id uuid,p_expected_revision bigint,p_payload jsonb)
returns setof public.active_attempt
language plpgsql security invoker set search_path='' as $$
declare owner uuid := (select auth.uid()); row_count integer;
begin
  if owner is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if p_owner_id is distinct from owner then raise exception 'Owner changed before save' using errcode='42501'; end if;
  if p_expected_revision is null or p_expected_revision < 0 then raise exception 'Invalid expected revision' using errcode='22023'; end if;
  if p_expected_revision = 0 then
    return query insert into public.active_attempt(user_id,payload,revision) values(owner,p_payload,1) returning *;
  else
    return query update public.active_attempt a set payload=p_payload,revision=a.revision+1
      where a.user_id=owner and a.revision=p_expected_revision returning a.*;
    get diagnostics row_count = row_count;
    if row_count = 0 then raise exception 'ACTIVE_CONFLICT' using errcode='PT409'; end if;
  end if;
end $$;
revoke all on function public.drive_save_active(uuid,bigint,jsonb) from public, anon;
grant execute on function public.drive_save_active(uuid,bigint,jsonb) to authenticated;

commit;
