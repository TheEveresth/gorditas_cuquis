-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      015_AjustesOperacion  Paso: 2 (3b)
-- Proposito: cerrar una cuenta que ya quedo pagada sin pasar por cobrar_items.
-- Requiere:  ninguno
-- Rollback:  99_rollback_ajustes_operacion.sql
-- Verificar: la consulta del final devuelve una fila con anon y EXECUTE.

-- Una cuenta solo se cerraba dentro de cobrar_items. Si despues de un cobro parcial se
-- descarta o se quita lo que faltaba, todo lo que queda esta pagado pero nadie la cierra:
-- sigue "abierta" y el cobro no tiene nada que cobrar (prueba del 2026-12-12, orden #52).
--
-- Cierra igual que cobrar_items (cerrada, entregado, closed_at) y solo si la orden sigue
-- abierta, tiene al menos un renglon y ninguno esta sin pagar. Una orden sin renglones no
-- se cierra aqui: eso es una cancelacion, otra cosa. No registra pagos ni cambia montos.
create or replace function public.cerrar_orden_pagada(p_orden_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_renglones  integer;
  v_pendientes integer;
  v_cerrada    boolean := false;
begin
  -- Bloquea la orden para que no se le agregue nada entre la cuenta y el cierre.
  perform 1 from public.ordenes
   where id = p_orden_id and estado = 'abierta'
   for update;

  if not found then
    return jsonb_build_object('cerrada', false, 'motivo', 'no_abierta');
  end if;

  select count(*), count(*) filter (where coalesce(pagado, false) = false)
    into v_renglones, v_pendientes
  from public.orden_items
  where orden_id = p_orden_id;

  if v_renglones > 0 and v_pendientes = 0 then
    update public.ordenes
       set estado             = 'cerrada',
           estado_preparacion = 'entregado',
           closed_at          = now()
     where id = p_orden_id;
    v_cerrada := true;
  end if;

  return jsonb_build_object(
    'cerrada',    v_cerrada,
    'renglones',  v_renglones,
    'pendientes', v_pendientes
  );
end;
$function$;

revoke all on function public.cerrar_orden_pagada(uuid) from public;
grant execute on function public.cerrar_orden_pagada(uuid) to anon;

select grantee, privilege_type
from information_schema.routine_privileges
where routine_schema = 'public' and routine_name = 'cerrar_orden_pagada';
