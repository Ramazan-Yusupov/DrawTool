create or replace function public.apply_project_updates(projects jsonb)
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
    item.name,
    item.created_at,
    item.updated_at,
    item.payload,
    null,
    now()
  from jsonb_to_recordset(projects) as item(
    id text,
    name text,
    created_at bigint,
    updated_at bigint,
    payload jsonb
  )
  where (select auth.uid()) is not null
    and char_length(item.id) between 1 and 200
    and char_length(item.name) between 1 and 200
  on conflict (user_id, id) do update
  set
    name = excluded.name,
    created_at = excluded.created_at,
    updated_at = excluded.updated_at,
    payload = excluded.payload,
    deleted_at = null,
    synced_at = excluded.synced_at
  where excluded.updated_at > public.projects.updated_at;
$$;

revoke all on function public.apply_project_updates(jsonb) from public;
grant execute on function public.apply_project_updates(jsonb) to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'projects'
  ) then
    alter publication supabase_realtime add table public.projects;
  end if;
end
$$;

