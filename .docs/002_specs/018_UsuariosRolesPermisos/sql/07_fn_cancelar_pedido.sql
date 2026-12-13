-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      018_UsuariosRolesPermisos    Paso: 1 (lo usa la app en el paso 6)
-- Proposito: cancelar una orden con el token de quien cancela y permisos: `cancelar_pedido`
--            para pedirlo; `autorizar_cancelacion` para no pedir autorizacion o para darla.
-- Requiere:  01, 02, 03, 04
-- Rollback:  99_rollback_usuarios_roles_permisos.sql
-- Verificar: la consulta del final: cancelar_pedido con EXECUTE para anon y security definer.
-- Mismas reglas que cancelar_orden (plan 016), que sigue hasta el script 08. Nombre nuevo
-- porque los argumentos tendrian los mismos tipos que la vieja.

create or replace function public.cancelar_pedido(
  p_token uuid, p_orden_id uuid, p_motivo text, p_detalle text,
  p_autoriza_numero text, p_autoriza_password text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_quien    uuid := public.sesion_con_permiso(p_token, 'cancelar_pedido');
  v_autoriza uuid;
  v_folio    bigint;
begin
  -- Quien tiene el permiso de autorizar se autoriza solo. Si no, otro usuario con ese permiso
  -- escribe su numero de empleado y su contrasena.
  if 'autorizar_cancelacion' = any(public.permisos_de_empleado(v_quien)) then
    v_autoriza := v_quien;
  else
    select e.id into v_autoriza
      from public.empleados e
      join public.usuarios u on u.empleado_id = e.id
     where e.numero_empleado = trim(coalesce(p_autoriza_numero, ''))
       and u.password_hash = extensions.crypt(coalesce(p_autoriza_password, ''), u.password_hash)
       and 'autorizar_cancelacion' = any(public.permisos_de_empleado(e.id));

    if v_autoriza is null then
      raise exception 'Autorización no válida: se necesita el número y la contraseña de alguien que pueda autorizar cancelaciones';
    end if;
  end if;

  if p_motivo is null or p_motivo not in ('cliente_se_fue', 'error_captura', 'duplicado', 'otro') then
    raise exception 'Elige el motivo de la cancelación';
  end if;

  if p_motivo = 'otro' and coalesce(trim(p_detalle), '') = '' then
    raise exception 'Escribe el motivo de la cancelación';
  end if;

  select folio into v_folio
    from public.ordenes
   where id = p_orden_id and estado = 'abierta'
   for update;

  if not found then
    raise exception 'La orden ya no está abierta';
  end if;

  if exists (select 1 from public.orden_items where orden_id = p_orden_id and coalesce(pagado, false))
     or exists (select 1 from public.pagos_venta where orden_id = p_orden_id) then
    raise exception 'La orden tiene pagos: no se puede cancelar. Quita lo pendiente y la cuenta se cierra sola';
  end if;

  update public.ordenes
     set estado               = 'cancelada',
         cancelada_at         = now(),
         closed_at            = now(),
         cancelada_por        = v_quien,
         cancelacion_autorizo = v_autoriza,
         motivo_cancelacion   = p_motivo,
         detalle_cancelacion  = nullif(trim(p_detalle), '')
   where id = p_orden_id;

  return jsonb_build_object('folio', v_folio, 'autorizo', v_autoriza);
end;
$function$;

revoke all on function public.cancelar_pedido(uuid, uuid, text, text, text, text) from public;
grant execute on function public.cancelar_pedido(uuid, uuid, text, text, text, text) to anon;

-- Verificar
select p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_ejecuta,
       p.prosecdef as security_definer
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname = 'cancelar_pedido';
