-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      016_CajaYCancelacion  Paso: 1
-- Proposito: cobrar con uno o varios pagos (efectivo y tarjeta), solo con caja abierta, y
--            guardar lo recibido y el cambio.
-- Requiere:  01, 02
-- Rollback:  99_rollback_caja_y_cancelacion.sql
-- Verificar: la consulta del final muestra EXECUTE para anon.

-- Sucesora de cobrar_items (que sigue existiendo hasta el paso 5 del plan). Igual que ella,
-- el total lo calcula la base a partir de los renglones; el navegador solo dice como se
-- reparte. p_pagos es un arreglo:
--   [{"metodo": "efectivo", "monto": 60, "recibido": 100}, {"metodo": "tarjeta", "monto": 40}]
-- "recibido" es opcional y solo cuenta en efectivo. Los montos deben sumar el total exacto.
create or replace function public.cobrar_items_pagos(
  p_orden_id uuid, p_item_ids uuid[], p_pagos jsonb, p_empleado_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_corte_id   uuid;
  v_total      numeric;
  v_cobrados   integer;
  v_pendientes integer;
  v_cerrada    boolean := false;
  v_pago       jsonb;
  v_metodo     text;
  v_monto      numeric;
  v_recibido   numeric;
  v_suma       numeric := 0;
  v_cambio     numeric := 0;
begin
  if p_item_ids is null or array_length(p_item_ids, 1) is null then
    raise exception 'No se recibieron productos para cobrar';
  end if;

  if p_pagos is null or jsonb_typeof(p_pagos) <> 'array' or jsonb_array_length(p_pagos) = 0 then
    raise exception 'No se recibio la forma de pago';
  end if;

  -- for share: cerrar_caja (for update) espera a que este cobro termine, y al reves.
  select id into v_corte_id from public.cortes_caja where estado = 'abierto' for share;
  if v_corte_id is null then
    raise exception 'La caja no esta abierta: abrela antes de cobrar';
  end if;

  perform 1 from public.ordenes where id = p_orden_id and estado = 'abierta' for update;
  if not found then
    raise exception 'La orden ya no esta abierta';
  end if;

  -- Bloquea los renglones para que dos cajas no cobren lo mismo a la vez.
  perform 1 from public.orden_items
   where id = any(p_item_ids) and orden_id = p_orden_id
   for update;

  select round(coalesce(sum(cantidad * precio_unitario), 0), 2), count(*)
    into v_total, v_cobrados
  from public.orden_items
  where id = any(p_item_ids)
    and orden_id = p_orden_id
    and coalesce(pagado, false) = false;

  if v_cobrados = 0 then
    raise exception 'Los productos seleccionados ya estaban cobrados';
  end if;

  -- Primero se valida todo; despues se escribe.
  for v_pago in select value from jsonb_array_elements(p_pagos) loop
    v_metodo   := v_pago ->> 'metodo';
    v_monto    := round((v_pago ->> 'monto')::numeric, 2);
    v_recibido := nullif(v_pago ->> 'recibido', '')::numeric;

    if v_metodo is null or v_metodo not in ('efectivo', 'tarjeta') then
      raise exception 'Metodo de pago no valido: %', coalesce(v_metodo, '(vacio)');
    end if;

    if v_monto is null or v_monto <= 0 then
      raise exception 'Cada pago debe ser mayor a cero';
    end if;

    if v_metodo = 'efectivo' and v_recibido is not null and v_recibido < v_monto then
      raise exception 'Lo recibido en efectivo (%) no alcanza para %', v_recibido, v_monto;
    end if;

    v_suma := v_suma + v_monto;
  end loop;

  if v_suma <> v_total then
    raise exception 'Los pagos suman % y la cuenta es de %', v_suma, v_total;
  end if;

  for v_pago in select value from jsonb_array_elements(p_pagos) loop
    v_metodo   := v_pago ->> 'metodo';
    v_monto    := round((v_pago ->> 'monto')::numeric, 2);
    v_recibido := case when v_metodo = 'efectivo'
                       then round(nullif(v_pago ->> 'recibido', '')::numeric, 2) end;

    insert into public.pagos_venta
      (orden_id, metodo_pago, monto, cobrado_por, corte_id, efectivo_recibido, cambio)
    values
      (p_orden_id, v_metodo, v_monto, p_empleado_id, v_corte_id, v_recibido,
       case when v_recibido is not null then v_recibido - v_monto end);

    if v_recibido is not null then
      v_cambio := v_cambio + (v_recibido - v_monto);
    end if;
  end loop;

  update public.orden_items
     set pagado = true
   where id = any(p_item_ids)
     and orden_id = p_orden_id
     and coalesce(pagado, false) = false;

  select count(*) into v_pendientes
  from public.orden_items
  where orden_id = p_orden_id and coalesce(pagado, false) = false;

  if v_pendientes = 0 then
    update public.ordenes
       set estado             = 'cerrada',
           estado_preparacion = 'entregado',
           closed_at          = now()
     where id = p_orden_id;
    v_cerrada := true;
  end if;

  return jsonb_build_object(
    'total_cobrado',  v_total,
    'items_cobrados', v_cobrados,
    'pendientes',     v_pendientes,
    'cerrada',        v_cerrada,
    'cambio',         v_cambio,
    'corte_id',       v_corte_id
  );
end;
$function$;

revoke all on function public.cobrar_items_pagos(uuid, uuid[], jsonb, uuid) from public;
grant execute on function public.cobrar_items_pagos(uuid, uuid[], jsonb, uuid) to anon;

select routine_name, grantee, privilege_type
from information_schema.routine_privileges
where routine_schema = 'public' and grantee = 'anon' and routine_name = 'cobrar_items_pagos';
