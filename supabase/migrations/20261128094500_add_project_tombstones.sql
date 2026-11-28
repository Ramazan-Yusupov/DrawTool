alter table public.projects
  alter column payload drop not null,
  add column if not exists deleted_at bigint;

create index if not exists projects_user_deleted_idx
on public.projects (user_id, deleted_at)
where deleted_at is not null;

create or replace function public.apply_project_deletions(deletions jsonb)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.projects (
    user_id, id, name, created_at, updated_at, payload, deleted_at, synced_at
  )
  select
    (select auth.uid()),
    item.id,
    'Удалённый проект',
    item.deleted_at,
    item.deleted_at,
    null,
    item.deleted_at,
    now()
  from jsonb_to_recordset(deletions) as item(id text, deleted_at bigint)
  where (select auth.uid()) is not null
    and char_length(item.id) between 1 and 200
  on conflict (user_id, id) do update
  set
    name = excluded.name,
    updated_at = excluded.updated_at,
    payload = null,
    deleted_at = excluded.deleted_at,
    synced_at = excluded.synced_at
  where excluded.deleted_at >= public.projects.updated_at;
$$;

revoke all on function public.apply_project_deletions(jsonb) from public;
grant execute on function public.apply_project_deletions(jsonb) to authenticated;

