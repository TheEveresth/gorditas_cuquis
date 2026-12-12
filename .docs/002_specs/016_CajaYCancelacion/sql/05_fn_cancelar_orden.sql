-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      016_CajaYCancelacion  Paso: 1
-- Proposito: cancelar un pedido sin pagos, con motivo y autorizacion de un administrador.
-- Requiere:  01
-- Rollback:  99_rollback_caja_y_cancelacion.sql
-- Verificar: la consulta del final muestra EXECUTE para anon.

-- Solo un admin cancela (spec 016). El navegador puede falsear p_empleado_id, asi que la
-- autorizacion no confia en el: se verifica el numero y la contrasena de un admin activo con
-- bcrypt, igual que login_empleado. p_empleado_id queda como "quien lo pidio".
-- Un pedido con algo cobrado no se cancela: no hay devoluciones en el sistema.
create or replace function public.cancelar_orden(
  p_orden_id uuid,
  p_empleado_id uuid,
  p_motivo text,
  p_detalle text,
  p_admin_numero text,
  p_admin_password text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_admin uuid;
  v_folio bigint;
begin
  select e.id into v_admin
  from public.empleados e
  join public.roles_sistema r on r.id = e.rol_sistema_id
  where e.numero_empleado = p_admin_numero
    and e.activo
    and r.nombre = 'admin'
    and e.password_hash = extensions.crypt(p_admin_password, e.password_hash);

  if v_admin is null then
    raise exception 'Autorizacion no valida: se necesita el numero y la contrasena de un administrador';
  end if;

  if not exists (select 1 from public.empleados where id = p_empleado_id and activo) then
    raise exception 'Empleado no valido';
  end if;

  if p_motivo is null or p_motivo not in ('cliente_se_fue', 'error_captura', 'duplicado', 'otro') then
    raise exception 'Elige el motivo de la cancelacion';
  end if;

  if p_motivo = 'otro' and coalesce(trim(p_detalle), '') = '' then
    raise exception 'Escribe el motivo de la cancelacion';
  end if;

  select folio into v_folio
  from public.ordenes
  where id = p_orden_id and estado = 'abierta'
  for update;

  if not found then
    raise exception 'La orden ya no esta abierta';
  end if;

  if exists (select 1 from public.orden_items where orden_id = p_orden_id and coalesce(pagado, false))
     or exists (select 1 from public.pagos_venta where orden_id = p_orden_id) then
    raise exception 'La orden tiene pagos: no se puede cancelar. Quita lo pendiente y la cuenta se cierra sola';
  end if;

  update public.ordenes
     set estado               = 'cancelada',
         cancelada_at         = now(),
         closed_at            = now(),
         cancelada_por        = p_empleado_id,
         cancelacion_autorizo = v_admin,
         motivo_cancelacion   = p_motivo,
         detalle_cancelacion  = nullif(trim(p_detalle), '')
   where id = p_orden_id;

  return jsonb_build_object('folio', v_folio, 'autorizo', v_admin);
end;
$function$;

revoke all on function public.cancelar_orden(uuid, uuid, text, text, text, text) from public;
grant execute on function public.cancelar_orden(uuid, uuid, text, text, text, text) to anon;

select routine_name, grantee, privilege_type
from information_schema.routine_privileges
where routine_schema = 'public' and grantee = 'anon' and routine_name = 'cancelar_orden';
