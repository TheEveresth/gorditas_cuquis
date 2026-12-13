-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      020_ClavesComanda    Paso: 2
-- Proposito: admin_guardar_modificador acepta y valida la clave. Copia de la version vigente
--            (017/sql/03, revisada en la base el 2026-12-12) mas p_clave.
-- Requiere:  01
-- Rollback:  99_rollback_claves.sql
-- Verificar: la consulta del final lista UNA sola firma, la de 7 argumentos, con anon_ejecuta.
-- Sin corte: p_clave tiene default null, asi que el datos.js de hoy (6 argumentos, por nombre)
-- sigue funcionando entre este script y el despliegue del codigo. Si p_clave llega nula en un
-- cambio, la clave que ya tenia se conserva; para quitarla se manda '' (cadena vacia).

create or replace function public.admin_guardar_modificador(
  p_token uuid, p_id uuid, p_grupo text, p_nombre text, p_precio_delta numeric, p_activo boolean,
  p_clave text default null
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
  v_clave   text := nullif(upper(trim(coalesce(p_clave, ''))), '');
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
    -- Nula = no se envio (codigo anterior al plan 020): se conserva la que tenia.
    if p_clave is null then
      v_clave := v_antes.clave;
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

  if v_clave is not null and v_clave !~ '^[A-Z0-9]{1,4}$' then
    raise exception 'La clave lleva de 1 a 4 letras o números, sin espacios ni acentos';
  end if;

  if exists (select 1 from public.modificadores
              where grupo = p_grupo and lower(nombre) = lower(v_nombre)
                and id is distinct from p_id) then
    raise exception 'Ya existe "%" en %', v_nombre, lower(v_grupo.nombre);
  end if;

  if v_clave is not null and exists (select 1 from public.modificadores
              where grupo = p_grupo and clave = v_clave and id is distinct from p_id) then
    raise exception 'La clave "%" ya la usa otra opción de %', v_clave, lower(v_grupo.nombre);
  end if;

  if p_id is not null and v_antes.activo and not v_activo and v_grupo.minimo >= 1
     and not exists (select 1 from public.modificadores
                      where grupo = p_grupo and activo and id <> p_id) then
    raise exception 'Es la última opción activa de %: la gordita la necesita', lower(v_grupo.nombre);
  end if;

  if p_id is null then
    insert into public.modificadores (grupo, nombre, precio_delta, activo, clave)
    values (p_grupo, v_nombre, round(p_precio_delta, 2), v_activo, v_clave)
    returning id into v_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, despues)
    select v_admin, 'modificadores', v_id::text, 'alta', to_jsonb(m)
      from public.modificadores m where m.id = v_id;
  else
    update public.modificadores
       set nombre = v_nombre, precio_delta = round(p_precio_delta, 2), activo = v_activo,
           clave = v_clave
     where id = p_id;
    v_id := p_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, antes, despues)
    select v_admin, 'modificadores', v_id::text, 'cambio', to_jsonb(v_antes), to_jsonb(m)
      from public.modificadores m where m.id = v_id;
  end if;

  return v_id;
end;
$function$;

revoke all on function public.admin_guardar_modificador(uuid, uuid, text, text, numeric, boolean, text) from public;
grant execute on function public.admin_guardar_modificador(uuid, uuid, text, text, numeric, boolean, text) to anon;

-- La de 6 argumentos se borra DESPUES de crear la nueva: con las dos vivas, PostgREST no sabria
-- a cual llamar con 6 argumentos.
drop function if exists public.admin_guardar_modificador(uuid, uuid, text, text, numeric, boolean);

-- Verificar
select p.oid::regprocedure as firma,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_ejecuta,
       p.prosecdef as security_definer
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'admin_guardar_modificador';
