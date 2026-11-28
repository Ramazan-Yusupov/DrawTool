create table if not exists public.projects (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 200),
  name text not null check (char_length(name) between 1 and 200),
  created_at bigint not null,
  updated_at bigint not null,
  payload jsonb,
  deleted_at bigint,
  synced_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.projects enable row level security;

revoke all on table public.projects from anon, authenticated;
grant select, insert, update, delete on table public.projects to authenticated;
grant all on table public.projects to service_role;

create policy "Users can read their projects"
on public.projects for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create their projects"
on public.projects for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their projects"
on public.projects for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete their projects"
on public.projects for delete
to authenticated
using ((select auth.uid()) = user_id);

create index projects_user_updated_idx
on public.projects (user_id, updated_at desc);

