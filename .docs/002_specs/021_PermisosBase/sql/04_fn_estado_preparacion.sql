-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      021_PermisosBase          Paso: 5
-- Proposito: avanzar el estado de preparacion de una orden (pantalla Pedidos) con el token de la
--            sesion: la base revisa el permiso `pedidos` y solo deja pasar al estado que sigue.
-- Requiere:  03_fn_cobro_con_token.sql
-- Rollback:  99_rollback_estado_preparacion.sql
-- Verificar: la consulta del final.

-- Hoy Pedidos hace un UPDATE directo a ordenes con anon. El UPDATE directo se retira en el paso 7;
-- hasta entonces la pantalla ya usa esta funcion.

-- La secuencia es la misma de modeloOrden.siguienteEstado (js/core/orden.js):
--   local:          (pendiente / en_produccion) -> servido -> listo
--   los demas tipos: cualquier estado            -> listo
--   listo y entregado no avanzan desde Pedidos.
-- Si se cambia una, se cambia la otra.
create or replace function public.cambiar_estado_preparacion_sesion(
  p_token uuid, p_orden_id uuid, p_estado text)
returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_empleado uuid := public.sesion_con_permiso(p_token, 'pedidos');
  v_orden    public.ordenes%rowtype;
  v_sigue    text;
begin
  select * into v_orden from public.ordenes where id = p_orden_id for update;

  if not found then
    raise exception 'La orden no existe';
  end if;

  if v_orden.estado <> 'abierta' then
    raise exception 'La orden ya no está abierta: no se guardó el cambio';
  end if;

  v_sigue := case
    when v_orden.estado_preparacion in ('listo', 'entregado') then null
    when v_orden.tipo = 'local' and v_orden.estado_preparacion = 'servido' then 'listo'
    when v_orden.tipo = 'local' then 'servido'
    else 'listo'
  end;

  if v_sigue is null or p_estado is distinct from v_sigue then
    raise exception 'La orden ya cambió de estado: actualiza la pantalla';
  end if;

  update public.ordenes set estado_preparacion = v_sigue where id = p_orden_id;

  return jsonb_build_object('orden_id', p_orden_id, 'estado_preparacion', v_sigue,
                            'cambiado_por', v_empleado);
end;
$$;

revoke all on function public.cambiar_estado_preparacion_sesion(uuid, uuid, text) from public, authenticated;
grant execute on function public.cambiar_estado_preparacion_sesion(uuid, uuid, text) to anon;

notify pgrst, 'reload schema';

-- Verificacion (solo lectura): una fila, prosecdef = true, search_path=public,
-- permisos postgres=X y anon=X, sin authenticated.
select p.proname, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef,
       array_to_string(p.proconfig, ',') as config, array_to_string(p.proacl, ' | ') as permisos
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'cambiar_estado_preparacion_sesion';
