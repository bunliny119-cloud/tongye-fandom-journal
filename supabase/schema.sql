-- 同页 v4 schema
-- 建议在全新 Supabase 项目中执行。若项目已有同名表或 policies，请先备份并审计。
-- 前端只使用 Publishable Key；绝对不要把 service_role / Secret Key 放入浏览器。

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default '同页创作者' check (char_length(nickname) <= 40),
  avatar_url text,
  bio text not null default '' check (char_length(bio) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 公开资料与私密资料分离：此表只存昵称和头像，不存 bio。
create table if not exists public.public_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default '同页创作者',
  avatar_url text,
  updated_at timestamptz not null default now()
);

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  content text not null default '',
  entry_type text not null default '其他',
  fandom text not null default '',
  pairing text not null default '',
  visibility text not null default 'private' check (visibility in ('private','public')),
  status text not null default 'draft' check (status in ('draft','published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);

create table if not exists public.entry_tags (
  entry_id uuid not null references public.entries(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (entry_id, tag_id)
);

create table if not exists public.bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id uuid not null references public.entries(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, entry_id)
);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists entries_set_updated_at on public.entries;
create trigger entries_set_updated_at before update on public.entries
for each row execute function public.set_updated_at();

-- 维护只含公开字段的 public_profiles。函数由表 owner 执行，客户端不能直接写该表。
create or replace function public.sync_public_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.public_profiles (id, nickname, avatar_url, updated_at)
  values (new.id, new.nickname, new.avatar_url, now())
  on conflict (id) do update
    set nickname = excluded.nickname,
        avatar_url = excluded.avatar_url,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_sync_public on public.profiles;
create trigger profiles_sync_public
after insert or update of nickname, avatar_url on public.profiles
for each row execute function public.sync_public_profile();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  chosen_nickname text;
begin
  chosen_nickname := coalesce(nullif(trim(new.raw_user_meta_data ->> 'nickname'), ''), '同页创作者');
  insert into public.profiles (id, nickname) values (new.id, left(chosen_nickname, 40))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- RLS
alter table public.profiles enable row level security;
alter table public.public_profiles enable row level security;
alter table public.entries enable row level security;
alter table public.tags enable row level security;
alter table public.entry_tags enable row level security;
alter table public.bookmarks enable row level security;

-- 先清理本 schema 中本脚本使用的 policy 名称，避免重复执行失败。
drop policy if exists profiles_owner_select on public.profiles;
drop policy if exists profiles_owner_insert on public.profiles;
drop policy if exists profiles_owner_update on public.profiles;
drop policy if exists public_profiles_read on public.public_profiles;
drop policy if exists entries_read_visible_or_owner on public.entries;
drop policy if exists entries_owner_insert on public.entries;
drop policy if exists entries_owner_update on public.entries;
drop policy if exists entries_owner_delete on public.entries;
drop policy if exists tags_read_all on public.tags;
drop policy if exists tags_insert_auth on public.tags;
drop policy if exists entry_tags_read_visible_or_owner on public.entry_tags;
drop policy if exists entry_tags_owner_manage on public.entry_tags;
drop policy if exists bookmarks_owner_read on public.bookmarks;
drop policy if exists bookmarks_owner_insert_public on public.bookmarks;
drop policy if exists bookmarks_owner_delete on public.bookmarks;

create policy profiles_owner_select on public.profiles
for select to authenticated using (auth.uid() = id);
create policy profiles_owner_insert on public.profiles
for insert to authenticated with check (auth.uid() = id);
create policy profiles_owner_update on public.profiles
for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy public_profiles_read on public.public_profiles
for select to anon, authenticated using (true);

create policy entries_read_visible_or_owner on public.entries
for select to anon, authenticated
using (
  auth.uid() = user_id
  or (visibility = 'public' and status = 'published')
);
create policy entries_owner_insert on public.entries
for insert to authenticated with check (auth.uid() = user_id);
create policy entries_owner_update on public.entries
for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy entries_owner_delete on public.entries
for delete to authenticated using (auth.uid() = user_id);

create policy tags_read_all on public.tags
for select to anon, authenticated using (true);
-- 标签由已登录用户创建；建议生产环境改为受控标签词表或 RPC，以防滥用。
create policy tags_insert_auth on public.tags
for insert to authenticated with check (true);

create policy entry_tags_read_visible_or_owner on public.entry_tags
for select to anon, authenticated using (
  exists (
    select 1 from public.entries e
    where e.id = entry_tags.entry_id
      and (e.user_id = auth.uid() or (e.visibility = 'public' and e.status = 'published'))
  )
);
create policy entry_tags_owner_manage on public.entry_tags
for all to authenticated using (
  exists (select 1 from public.entries e where e.id = entry_tags.entry_id and e.user_id = auth.uid())
) with check (
  exists (select 1 from public.entries e where e.id = entry_tags.entry_id and e.user_id = auth.uid())
);

create policy bookmarks_owner_read on public.bookmarks
for select to authenticated using (auth.uid() = user_id);
create policy bookmarks_owner_insert_public on public.bookmarks
for insert to authenticated with check (
  auth.uid() = user_id and exists (
    select 1 from public.entries e
    where e.id = bookmarks.entry_id
      and e.visibility = 'public' and e.status = 'published'
  )
);
create policy bookmarks_owner_delete on public.bookmarks
for delete to authenticated using (auth.uid() = user_id);

-- 列级权限：profiles 只允许用户读写自己的个人资料；不给客户端写 id/created_at。
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (id, nickname, bio, avatar_url) on public.profiles to authenticated;
grant update (nickname, bio, avatar_url, updated_at) on public.profiles to authenticated;

revoke all on public.public_profiles from anon, authenticated;
grant select (id, nickname, avatar_url, updated_at) on public.public_profiles to anon, authenticated;

grant select, insert, update, delete on public.entries to authenticated;
grant select on public.entries to anon;
grant select on public.tags to anon, authenticated;
grant insert on public.tags to authenticated;
grant select, insert, delete on public.entry_tags to authenticated;
grant select on public.entry_tags to anon;
grant select, insert, delete on public.bookmarks to authenticated;

-- 头像桶：公开读取；每个用户只能在自己的 UUID 文件夹上传/更新/删除。
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set public = true, file_size_limit = 2097152,
    allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists avatars_public_read on storage.objects;
drop policy if exists avatars_owner_insert on storage.objects;
drop policy if exists avatars_owner_update on storage.objects;
drop policy if exists avatars_owner_delete on storage.objects;

create policy avatars_public_read on storage.objects
for select to anon, authenticated using (bucket_id = 'avatars');

create policy avatars_owner_insert on storage.objects
for insert to authenticated with check (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
);
create policy avatars_owner_update on storage.objects
for update to authenticated using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
) with check (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
);
create policy avatars_owner_delete on storage.objects
for delete to authenticated using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
);

-- 注意：这是适用于新项目的基础 schema。执行后仍须按 README 完成 RLS 实测。
