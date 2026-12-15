create table if not exists public.cotizador_config (
  id smallint primary key default 1 check (id = 1),
  settings jsonb not null,
  shirts jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.cotizador_config enable row level security;

revoke all on table public.cotizador_config from anon, authenticated;
grant all on table public.cotizador_config to service_role;


-- Límite de intentos (inicio de sesión y solicitudes de cotización).
create table if not exists public.rate_limit_attempts (
  key text primary key,
  attempts integer not null,
  window_started_at timestamptz not null
);

alter table public.rate_limit_attempts enable row level security;

revoke all on table public.rate_limit_attempts from anon, authenticated;
grant all on table public.rate_limit_attempts to service_role;

-- Registra un intento. Devuelve 0 si se permite, o los segundos que faltan para reintentar.
create or replace function public.register_rate_limit_attempt(
  p_key text,
  p_max integer,
  p_window_seconds integer
) returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_window interval := make_interval(secs => p_window_seconds);
  v_attempts integer;
  v_started_at timestamptz;
begin
  delete from public.rate_limit_attempts
  where window_started_at < now() - interval '1 day' and key <> p_key;

  insert into public.rate_limit_attempts as r (key, attempts, window_started_at)
  values (p_key, 1, now())
  on conflict (key) do update set
    attempts = case when r.window_started_at + v_window <= now() then 1 else r.attempts + 1 end,
    window_started_at = case when r.window_started_at + v_window <= now() then now() else r.window_started_at end
  returning r.attempts, r.window_started_at into v_attempts, v_started_at;

  if v_attempts <= p_max then
    return 0;
  end if;
  return greatest(1, ceil(extract(epoch from (v_started_at + v_window - now())))::integer);
end;
$$;

revoke execute on function public.register_rate_limit_attempt(text, integer, integer) from public, anon, authenticated;
grant execute on function public.register_rate_limit_attempt(text, integer, integer) to service_role;
