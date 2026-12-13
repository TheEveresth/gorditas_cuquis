-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      020_ClavesComanda    Paso: rollback
-- Proposito: deshacer 03, 02 y 01: volver a la funcion de 6 argumentos y quitar la columna.
-- Requiere:  que el codigo desplegado ya no mande p_clave ni lea modificadores.clave (volver
--            datos.js, orden.js y comanda.js a la version anterior al plan 020) ANTES de correrlo.
-- Rollback:  irreversible para las claves: se pierden. La bitacora conserva las que hubo.
-- Verificar: la consulta del final devuelve solo la firma de 6 argumentos y ninguna columna clave.

-- 03: la funcion anterior, tal como estaba (017/sql/03)
create or replace function public.admin_guardar_modificador(
  p_token uuid, p_id uuid, p_grupo text, p_nombre text, p_precio_delta numeric, p_activo boolean
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin   uuid := public.admin_de_sesion(p_token);
  v_nombre  text := regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
  v_activo  boolean := coalesce(p_activo, true);
  v_grupo   public.modificador_grupos;
  v_antes   public.modificadores;
  v_id      uuid;
begin
  if p_id is not null then
    select * into v_antes from public.modificadores where id = p_id for update;
    if not found then
      raise exception 'La opción ya no existe';
    end if;
    if p_grupo is distinct from v_antes.grupo then
      raise exception 'Una opción no puede cambiar de grupo';
    end if;
  end if;

  select * into v_grupo from public.modificador_grupos where clave = p_grupo;
  if not found then
    raise exception 'Grupo no válido';
  end if;

  if v_nombre = '' then
    raise exception 'Escribe el nombre';
  end if;

  if p_precio_delta is null or p_precio_delta < 0 then
    raise exception 'El precio adicional no puede estar vacío ni ser negativo';
  end if;

  if exists (select 1 from public.modificadores
              where grupo = p_grupo and lower(nombre) = lower(v_nombre)
                and id is distinct from p_id) then
    raise exception 'Ya existe "%" en %', v_nombre, lower(v_grupo.nombre);
  end if;

  if p_id is not null and v_antes.activo and not v_activo and v_grupo.minimo >= 1
     and not exists (select 1 from public.modificadores
                      where grupo = p_grupo and activo and id <> p_id) then
    raise exception 'Es la última opción activa de %: la gordita la necesita', lower(v_grupo.nombre);
  end if;

  if p_id is null then
    insert into public.modificadores (grupo, nombre, precio_delta, activo)
    values (p_grupo, v_nombre, round(p_precio_delta, 2), v_activo)
    returning id into v_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, despues)
    select v_admin, 'modificadores', v_id::text, 'alta', to_jsonb(m)
      from public.modificadores m where m.id = v_id;
  else
    update public.modificadores
       set nombre = v_nombre, precio_delta = round(p_precio_delta, 2), activo = v_activo
     where id = p_id;
    v_id := p_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, antes, despues)
    select v_admin, 'modificadores', v_id::text, 'cambio', to_jsonb(v_antes), to_jsonb(m)
      from public.modificadores m where m.id = v_id;
  end if;

  return v_id;
end;
$function$;

revoke all on function public.admin_guardar_modificador(uuid, uuid, text, text, numeric, boolean) from public;
grant execute on function public.admin_guardar_modificador(uuid, uuid, text, text, numeric, boolean) to anon;

drop function if exists public.admin_guardar_modificador(uuid, uuid, text, text, numeric, boolean, text);

-- 02 y 01
drop index if exists public.modificadores_grupo_clave_uk;
alter table public.modificadores drop constraint if exists modificadores_clave_formato;
alter table public.modificadores drop column if exists clave;

-- Verificar
select p.oid::regprocedure as firma
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'admin_guardar_modificador'
union all
select 'columna ' || column_name
  from information_schema.columns
 where table_schema = 'public' and table_name = 'modificadores' and column_name = 'clave';
