create table if not exists public.authorized_users (
  email text primary key check (email = lower(trim(email))),
  created_at timestamptz not null default now()
);

alter table public.authorized_users enable row level security;
revoke all on public.authorized_users from anon, authenticated;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (char_length(trim(username)) between 1 and 60),
  avatar_path text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create table if not exists public.user_documents (
  user_id uuid not null references auth.users(id) on delete cascade,
  document_key text not null check (
    document_key in ('goals', 'victories', 'pixel_grids', 'pixel_palettes', 'wall_quote')
  ),
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, document_key)
);

alter table public.user_documents enable row level security;

create or replace function public.is_authorized_user()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.authorized_users allowed
    join auth.users account on lower(account.email) = allowed.email
    where account.id = auth.uid()
  );
$$;

create or replace function public.reject_unauthorized_signup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is null or not exists (
    select 1
    from public.authorized_users
    where email = lower(trim(new.email))
  ) then
    raise exception 'This email address is not authorized to use this application.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists reject_unauthorized_signup on auth.users;
create trigger reject_unauthorized_signup
before insert on auth.users
for each row execute function public.reject_unauthorized_signup();

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, username)
  values (
    new.id,
    coalesce(nullif(split_part(new.email, '@', 1), ''), 'Nouveau membre')
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists create_profile_for_new_user on auth.users;
create trigger create_profile_for_new_user
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

drop policy if exists "Authorized users can read their profile" on public.profiles;
create policy "Authorized users can read their profile"
on public.profiles for select to authenticated
using (user_id = auth.uid() and public.is_authorized_user());

drop policy if exists "Authorized users can create their profile" on public.profiles;
create policy "Authorized users can create their profile"
on public.profiles for insert to authenticated
with check (user_id = auth.uid() and public.is_authorized_user());

drop policy if exists "Authorized users can update their profile" on public.profiles;
create policy "Authorized users can update their profile"
on public.profiles for update to authenticated
using (user_id = auth.uid() and public.is_authorized_user())
with check (user_id = auth.uid() and public.is_authorized_user());

drop policy if exists "Authorized users manage their documents" on public.user_documents;
create policy "Authorized users manage their documents"
on public.user_documents for all to authenticated
using (user_id = auth.uid() and public.is_authorized_user())
with check (user_id = auth.uid() and public.is_authorized_user());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Authorized users manage their avatar files" on storage.objects;
create policy "Authorized users manage their avatar files"
on storage.objects for all to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
  and public.is_authorized_user()
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
  and public.is_authorized_user()
);
