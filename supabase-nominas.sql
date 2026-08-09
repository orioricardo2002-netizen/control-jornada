-- Tablas para sincronizar el módulo de nómina entre dispositivos.
-- Ejecutar una vez en Supabase > SQL Editor.

create table if not exists public.nomina_config (
    user_id uuid primary key references auth.users(id) on delete cascade,
    config jsonb not null default '{}'::jsonb,
    updated_at timestamptz not null default now()
);

alter table public.nomina_config enable row level security;

drop policy if exists "nomina_config_select_own" on public.nomina_config;
create policy "nomina_config_select_own"
on public.nomina_config
for select
using (auth.uid() = user_id);

drop policy if exists "nomina_config_insert_own" on public.nomina_config;
create policy "nomina_config_insert_own"
on public.nomina_config
for insert
with check (auth.uid() = user_id);

drop policy if exists "nomina_config_update_own" on public.nomina_config;
create policy "nomina_config_update_own"
on public.nomina_config
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create table if not exists public.nominas (
    user_id uuid not null references auth.users(id) on delete cascade,
    periodo text not null,
    config jsonb not null default '{}'::jsonb,
    jornada jsonb not null default '{}'::jsonb,
    calculo jsonb not null default '{}'::jsonb,
    guardado_en timestamptz,
    updated_at timestamptz not null default now(),
    primary key (user_id, periodo)
);

alter table public.nominas enable row level security;

drop policy if exists "nominas_select_own" on public.nominas;
create policy "nominas_select_own"
on public.nominas
for select
using (auth.uid() = user_id);

drop policy if exists "nominas_insert_own" on public.nominas;
create policy "nominas_insert_own"
on public.nominas
for insert
with check (auth.uid() = user_id);

drop policy if exists "nominas_update_own" on public.nominas;
create policy "nominas_update_own"
on public.nominas
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "nominas_delete_own" on public.nominas;
create policy "nominas_delete_own"
on public.nominas
for delete
using (auth.uid() = user_id);
