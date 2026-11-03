-- Apply after schema.sql. Only the server's service role may use admin data.
create table public.drive_admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  actor text not null,
  user_id uuid not null,
  username text not null,
  action text not null check (action in ('create','reset','delete')),
  at bigint not null default ((extract(epoch from clock_timestamp()) * 1000)::bigint)
);
alter table public.drive_admin_audit enable row level security;
revoke all on public.drive_admin_audit from public,anon,authenticated;
grant select,insert on public.drive_admin_audit to service_role;
grant select,insert,update,delete on public.profiles to service_role;
grant select on public.attempts,public.lesson_progress,public.active_attempt to service_role;

create function public.drive_admin_student_stats(p_user_ids uuid[])
returns table(user_id uuid,activities bigint,tests bigint,correct bigint,total bigint,last_active_at bigint)
language sql stable security invoker set search_path='' as $$
  with a as (
    select x.user_id,count(*) as activities,
      count(*) filter(where coalesce(x.payload->>'kind','test') <> 'lesson') as tests,
      sum(x.correct_count) as correct,sum(x.total_count) as total,max(x.finished_at) as latest
    from public.attempts x where x.user_id=any(p_user_ids) group by x.user_id
  ), l as (
    select x.user_id,max(x.updated_at) as latest from public.lesson_progress x
    where x.user_id=any(p_user_ids) group by x.user_id
  )
  select ids.id,coalesce(a.activities,0),coalesce(a.tests,0),coalesce(a.correct,0),coalesce(a.total,0),
    greatest(a.latest,l.latest)
  from unnest(p_user_ids) as ids(id) left join a on a.user_id=ids.id left join l on l.user_id=ids.id;
$$;
revoke all on function public.drive_admin_student_stats(uuid[]) from public,anon,authenticated;
grant execute on function public.drive_admin_student_stats(uuid[]) to service_role;
