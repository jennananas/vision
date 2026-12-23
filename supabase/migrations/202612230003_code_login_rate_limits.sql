create table if not exists public.code_login_rate_limits (
  client_hash text primary key check (client_hash ~ '^[0-9a-f]{64}$'),
  attempt_count integer not null check (attempt_count > 0),
  window_started_at timestamptz not null,
  updated_at timestamptz not null
);

create index if not exists code_login_rate_limits_updated_at_idx
  on public.code_login_rate_limits (updated_at);

alter table public.code_login_rate_limits enable row level security;
revoke all on table public.code_login_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on table public.code_login_rate_limits to service_role;

create or replace function public.consume_code_login_attempt(p_client_hash text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_attempt_count integer;
  v_now timestamptz := clock_timestamp();
begin
  if p_client_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid client hash.' using errcode = '22023';
  end if;

  insert into public.code_login_rate_limits as existing_limit (
    client_hash,
    attempt_count,
    window_started_at,
    updated_at
  )
  values (p_client_hash, 1, v_now, v_now)
  on conflict (client_hash) do update
  set attempt_count = case
        when existing_limit.window_started_at <= v_now - interval '15 minutes' then 1
        else existing_limit.attempt_count + 1
      end,
      window_started_at = case
        when existing_limit.window_started_at <= v_now - interval '15 minutes' then v_now
        else existing_limit.window_started_at
      end,
      updated_at = v_now
  returning attempt_count into v_attempt_count;

  delete from public.code_login_rate_limits
  where updated_at < v_now - interval '24 hours';

  return v_attempt_count <= 10;
end;
$$;

create or replace function public.clear_code_login_attempts(p_client_hash text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_client_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid client hash.' using errcode = '22023';
  end if;

  delete from public.code_login_rate_limits
  where client_hash = p_client_hash;
end;
$$;

revoke all on function public.consume_code_login_attempt(text) from public, anon, authenticated;
revoke all on function public.clear_code_login_attempts(text) from public, anon, authenticated;
grant execute on function public.consume_code_login_attempt(text) to service_role;
grant execute on function public.clear_code_login_attempts(text) to service_role;
