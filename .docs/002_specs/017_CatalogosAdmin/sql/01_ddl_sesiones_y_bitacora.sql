-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      017_CatalogosAdmin    Paso: 1
-- Proposito: tablas de sesiones verificadas por la base y bitacora de cambios de catalogo.
-- Requiere:  ninguno
-- Rollback:  99_rollback_catalogos_admin.sql
-- Verificar: la consulta del final lista las 2 tablas con rls = true y sin privilegios de anon.

-- Sesiones: el token lo crea iniciar_sesion (02) y lo revisan las RPC de administracion.
-- Nadie la lee ni la escribe desde el navegador.
create table if not exists public.sesiones_empleado (
  token       uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references public.empleados(id) on delete cascade,
  creada_at   timestamptz not null default now(),
  expira_at   timestamptz not null,
  cerrada_at  timestamptz
);

create index if not exists sesiones_empleado_empleado_idx
  on public.sesiones_empleado (empleado_id);

alter table public.sesiones_empleado enable row level security;
revoke all on public.sesiones_empleado from anon, authenticated;

-- Bitacora: un renglon por cambio hecho con una RPC admin_*. antes/despues sin password_hash.
create table if not exists public.bitacora_catalogos (
  id          bigint generated always as identity primary key,
  fecha       timestamptz not null default now(),
  empleado_id uuid not null references public.empleados(id),
  tabla       text not null,
  registro    text not null,
  accion      text not null check (accion in ('alta', 'cambio', 'quitar')),
  antes       jsonb,
  despues     jsonb
);

create index if not exists bitacora_catalogos_fecha_idx
  on public.bitacora_catalogos (fecha desc);

alter table public.bitacora_catalogos enable row level security;
revoke all on public.bitacora_catalogos from anon, authenticated;

-- Verificar
select c.relname as tabla,
       c.relrowsecurity as rls,
       (select string_agg(privilege_type, ',')
          from information_schema.role_table_grants g
         where g.table_schema = 'public' and g.table_name = c.relname
           and g.grantee = 'anon') as privilegios_anon
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relname in ('sesiones_empleado', 'bitacora_catalogos');
