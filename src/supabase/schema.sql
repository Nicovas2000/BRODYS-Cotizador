create table if not exists public.cotizador_config (
  id smallint primary key default 1 check (id = 1),
  settings jsonb not null,
  shirts jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.cotizador_config enable row level security;

revoke all on table public.cotizador_config from anon, authenticated;
grant all on table public.cotizador_config to service_role;
