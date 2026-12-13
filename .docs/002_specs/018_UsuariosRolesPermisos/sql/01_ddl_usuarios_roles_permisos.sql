-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      018_UsuariosRolesPermisos    Paso: 1
-- Proposito: tablas de permisos, permisos por rol, usuarios y permisos extra por usuario;
--            roles_sistema.activo; empleados.password_hash deja de ser obligatoria.
-- Requiere:  plan 017, scripts 01 a 04
-- Rollback:  99_rollback_usuarios_roles_permisos.sql
-- Verificar: la consulta del final lista las 4 tablas con rls = true; permisos con SELECT para
--            anon y las otras 3 sin privilegios de anon.

-- Catalogo de permisos: lo define el sistema (02 lo llena). Solo nombres: el navegador lo lee
-- para pintar las casillas.
create table if not exists public.permisos (
  clave       text primary key,
  nombre      text not null,
  tipo        text not null check (tipo in ('pantalla', 'accion')),
  descripcion text,
  orden       integer not null default 0
);

alter table public.permisos enable row level security;
revoke all on public.permisos from anon, authenticated;
grant select on public.permisos to anon;
drop policy if exists "leer permisos" on public.permisos;
create policy "leer permisos" on public.permisos for select to anon using (true);

-- Un rol desactivado no deja entrar a sus usuarios. Solo se desactiva sin usuarios activos (05).
alter table public.roles_sistema add column if not exists activo boolean not null default true;

-- Lo que lleva cada rol.
create table if not exists public.rol_permisos (
  rol_id  uuid not null references public.roles_sistema(id) on delete cascade,
  permiso text not null references public.permisos(clave) on delete cascade,
  primary key (rol_id, permiso)
);

alter table public.rol_permisos enable row level security;
revoke all on public.rol_permisos from anon, authenticated;

-- Quien entra al sistema: siempre un empleado, uno a uno. Se entra con el numero de empleado
-- (es unico; los nombres se repiten) y la contrasena del usuario.
create table if not exists public.usuarios (
  id            uuid primary key default gen_random_uuid(),
  empleado_id   uuid not null unique references public.empleados(id),
  password_hash text not null,
  rol_id        uuid not null references public.roles_sistema(id),
  activo        boolean not null default true,
  created_at    timestamptz not null default now()
);

alter table public.usuarios enable row level security;
revoke all on public.usuarios from anon, authenticated;

-- Un empleado del personal ya no necesita contrasena: la tiene su usuario. La columna se quita
-- en el script 08; mientras, deja de ser obligatoria para dar de alta a quien no entra.
alter table public.empleados alter column password_hash drop not null;

-- Permisos extra de un usuario, encima de los de su rol.
create table if not exists public.usuario_permisos (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  permiso    text not null references public.permisos(clave) on delete cascade,
  primary key (usuario_id, permiso)
);

alter table public.usuario_permisos enable row level security;
revoke all on public.usuario_permisos from anon, authenticated;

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
   and c.relname in ('permisos', 'rol_permisos', 'usuarios', 'usuario_permisos')
 order by c.relname;
