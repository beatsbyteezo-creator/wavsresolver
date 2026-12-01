-- WavsResolver friend activity schema.
-- Run this once in Supabase Dashboard > SQL Editor.

create table if not exists public.friend_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 48),
  owner_id uuid not null references auth.users(id) on delete cascade,
  invite_code text not null unique default upper(replace(gen_random_uuid()::text, '-', '')),
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.friend_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 32),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.pack_activity (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  user_id uuid not null,
  display_name text not null,
  action text not null check (action in ('download', 'like', 'save')),
  pack_id text not null,
  pack_title text not null,
  creator text not null default '',
  cover_url text not null default '',
  created_at timestamptz not null default now(),
  foreign key (group_id, user_id)
    references public.group_members(group_id, user_id) on delete cascade
);

create table if not exists public.user_pack_actions (
  group_id uuid not null,
  user_id uuid not null,
  pack_id text not null,
  action text not null check (action in ('like', 'save')),
  pack_title text not null,
  creator text not null default '',
  cover_url text not null default '',
  created_at timestamptz not null default now(),
  primary key (group_id, user_id, pack_id, action),
  foreign key (group_id, user_id)
    references public.group_members(group_id, user_id) on delete cascade
);

create index if not exists pack_activity_group_created_idx
  on public.pack_activity(group_id, created_at desc);
create index if not exists user_pack_actions_group_action_idx
  on public.user_pack_actions(group_id, action, created_at desc);

alter table public.friend_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.pack_activity enable row level security;
alter table public.user_pack_actions enable row level security;

create or replace function public.is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group_id and user_id = auth.uid()
  );
$$;

revoke all on function public.is_group_member(uuid) from public, anon;
grant execute on function public.is_group_member(uuid) to authenticated;

drop policy if exists friend_groups_member_read on public.friend_groups;
create policy friend_groups_member_read on public.friend_groups
  for select to authenticated using (public.is_group_member(id));

drop policy if exists group_members_member_read on public.group_members;
create policy group_members_member_read on public.group_members
  for select to authenticated using (public.is_group_member(group_id));

drop policy if exists pack_activity_member_read on public.pack_activity;
create policy pack_activity_member_read on public.pack_activity
  for select to authenticated using (public.is_group_member(group_id));

drop policy if exists user_pack_actions_member_read on public.user_pack_actions;
create policy user_pack_actions_member_read on public.user_pack_actions
  for select to authenticated using (public.is_group_member(group_id));
drop policy if exists user_pack_actions_owner_insert on public.user_pack_actions;
create policy user_pack_actions_owner_insert on public.user_pack_actions
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id));
drop policy if exists user_pack_actions_owner_delete on public.user_pack_actions;
create policy user_pack_actions_owner_delete on public.user_pack_actions
  for delete to authenticated
  using (user_id = auth.uid() and public.is_group_member(group_id));

create or replace function public.create_friend_group(p_name text, p_display_name text)
returns table(group_id uuid, group_name text, invite_code text)
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_group public.friend_groups%rowtype;
  v_display text := nullif(trim(p_display_name), '');
  v_name text := nullif(trim(p_name), '');
begin
  if auth.uid() is null then raise exception 'Entre na sua conta primeiro.'; end if;
  if v_name is null or char_length(v_name) > 48 then raise exception 'O nome do grupo precisa ter de 1 a 48 caracteres.'; end if;
  if v_display is null or char_length(v_display) > 32 then raise exception 'Seu nome precisa ter de 1 a 32 caracteres.'; end if;

  insert into public.friend_groups(name, owner_id)
  values (v_name, auth.uid())
  returning * into v_group;

  insert into public.group_members(group_id, user_id, display_name)
  values (v_group.id, auth.uid(), v_display);

  return query select v_group.id, v_group.name, v_group.invite_code;
end;
$$;

create or replace function public.join_friend_group(p_invite_code text, p_display_name text)
returns table(group_id uuid, group_name text)
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_group public.friend_groups%rowtype;
  v_display text := nullif(trim(p_display_name), '');
begin
  if auth.uid() is null then raise exception 'Entre na sua conta primeiro.'; end if;
  if v_display is null or char_length(v_display) > 32 then raise exception 'Seu nome precisa ter de 1 a 32 caracteres.'; end if;

  select * into v_group
  from public.friend_groups
  where invite_code = upper(trim(coalesce(p_invite_code, '')));

  if v_group.id is null then raise exception 'Código de convite inválido.'; end if;

  insert into public.group_members(group_id, user_id, display_name)
  values (v_group.id, auth.uid(), v_display)
  on conflict (group_id, user_id) do update set display_name = excluded.display_name;

  return query select v_group.id, v_group.name;
end;
$$;

create or replace function public.toggle_group_pack_action(
  p_group_id uuid,
  p_pack_id text,
  p_action text,
  p_pack_title text,
  p_creator text default '',
  p_cover_url text default ''
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_display text;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta primeiro.'; end if;
  if p_action not in ('like', 'save') then raise exception 'Ação inválida.'; end if;
  if not public.is_group_member(p_group_id) then raise exception 'Você não faz parte deste grupo.'; end if;

  select display_name into v_display from public.group_members
  where group_id = p_group_id and user_id = auth.uid();

  delete from public.user_pack_actions
  where group_id = p_group_id and user_id = auth.uid()
    and pack_id = left(trim(p_pack_id), 200) and action = p_action;

  if found then return false; end if;

  insert into public.user_pack_actions(group_id, user_id, pack_id, action, pack_title, creator, cover_url)
  values (p_group_id, auth.uid(), left(trim(p_pack_id), 200), p_action,
    left(trim(p_pack_title), 300), left(coalesce(p_creator, ''), 160), left(coalesce(p_cover_url, ''), 1000));

  insert into public.pack_activity(group_id, user_id, display_name, action, pack_id, pack_title, creator, cover_url)
  values (p_group_id, auth.uid(), v_display, p_action, left(trim(p_pack_id), 200),
    left(trim(p_pack_title), 300), left(coalesce(p_creator, ''), 160), left(coalesce(p_cover_url, ''), 1000));

  return true;
end;
$$;

create or replace function public.record_group_download(
  p_group_id uuid,
  p_pack_id text,
  p_pack_title text,
  p_creator text default '',
  p_cover_url text default ''
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_display text;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta primeiro.'; end if;
  if not public.is_group_member(p_group_id) then raise exception 'Você não faz parte deste grupo.'; end if;

  select display_name into v_display from public.group_members
  where group_id = p_group_id and user_id = auth.uid();

  insert into public.pack_activity(group_id, user_id, display_name, action, pack_id, pack_title, creator, cover_url)
  values (p_group_id, auth.uid(), v_display, 'download', left(trim(p_pack_id), 200),
    left(trim(p_pack_title), 300), left(coalesce(p_creator, ''), 160), left(coalesce(p_cover_url, ''), 1000));
end;
$$;

revoke all on function public.create_friend_group(text, text) from public, anon;
revoke all on function public.join_friend_group(text, text) from public, anon;
revoke all on function public.toggle_group_pack_action(uuid, text, text, text, text, text) from public, anon;
revoke all on function public.record_group_download(uuid, text, text, text, text) from public, anon;
grant execute on function public.create_friend_group(text, text) to authenticated;
grant execute on function public.join_friend_group(text, text) to authenticated;
grant execute on function public.toggle_group_pack_action(uuid, text, text, text, text, text) to authenticated;
grant execute on function public.record_group_download(uuid, text, text, text, text) to authenticated;

revoke all on public.friend_groups, public.group_members, public.pack_activity, public.user_pack_actions from anon, public;
grant usage on schema public to authenticated;
grant select on public.friend_groups, public.group_members, public.pack_activity, public.user_pack_actions to authenticated;
grant insert, delete on public.user_pack_actions to authenticated;
