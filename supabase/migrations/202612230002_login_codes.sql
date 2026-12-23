create table if not exists public.login_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

alter table public.login_codes enable row level security;
revoke all on table public.login_codes from public, anon, authenticated;
grant select on table public.login_codes to service_role;

create table if not exists public.code_login_sessions (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);

alter table public.code_login_sessions enable row level security;
revoke all on table public.code_login_sessions from public, anon, authenticated;
grant select, insert, delete on table public.code_login_sessions to service_role;

drop policy if exists "Authorized users can create their profile" on public.profiles;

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
    join public.code_login_sessions code_session
      on code_session.user_id = account.id
    where account.id = auth.uid()
      and code_session.session_id::text = auth.jwt()->>'session_id'
      and code_session.expires_at > now()
  );
$$;

create or replace function public.prevent_username_change_by_users()
returns trigger
language plpgsql
set search_path = public, auth
as $$
begin
  if auth.uid() is not null and new.username is distinct from old.username then
    raise exception 'Usernames are administrator-managed.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_username_change_by_users on public.profiles;
create trigger prevent_username_change_by_users
before update of username on public.profiles
for each row execute function public.prevent_username_change_by_users();
