-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      016_CajaYCancelacion  Paso: 5
-- Proposito: cerrar el camino viejo de cobro y poner acentos a los mensajes de las RPC del plan.
-- Requiere:  01 a 05, y que la app ya use cobrar_items_pagos (v=2026-12-12j o posterior)
-- Rollback:  99_rollback_caja_y_cancelacion.sql (seccion 06)
-- Verificar: la consulta del final no devuelve filas.

-- 1. Nadie puede registrar un pago sin pasar por cobrar_items_pagos (que valida caja abierta,
--    montos y renglones). Hasta hoy anon tenia INSERT directo en pagos_venta con una politica
--    "with check (true)". El SELECT se queda: lo usan el panel, el ticket y el corte.
drop policy if exists "insert pagos" on public.pagos_venta;
revoke insert on public.pagos_venta from anon;

-- 2. El cobro viejo (un solo metodo, sin caja) ya no lo llama la app. Se revoca, no se borra,
--    para poder regresar con el rollback.
revoke execute on function public.cobrar_items(uuid, uuid[], text, uuid) from anon, public;

-- 3. Las mismas funciones de 03, 04 y 05, sin otro cambio que los acentos de los mensajes que
--    ve el cajero. create or replace conserva los GRANT.

create or replace function public.abrir_caja(p_empleado_id uuid, p_fondo numeric)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_corte public.cortes_caja;
begin
  if not exists (select 1 from public.empleados where id = p_empleado_id and activo) then
    raise exception 'Empleado no válido';
  end if;

  if p_fondo is null or p_fondo < 0 then
    raise exception 'El fondo inicial no puede ser negativo';
  end if;

  select * into v_corte from public.cortes_caja where estado = 'abierto';
  if found then
    raise exception 'Ya hay una caja abierta (corte #%)', v_corte.folio;
  end if;

  -- El indice unico cortes_caja_un_abierto impide dos aperturas a la vez aunque lleguen juntas.
  insert into public.cortes_caja (abierto_por, fondo_inicial)
  values (p_empleado_id, round(p_fondo, 2))
  returning * into v_corte;

  return jsonb_build_object('id', v_corte.id, 'folio', v_corte.folio, 'abierto_at', v_corte.abierto_at);
end;
$function$;

create or replace function public.registrar_movimiento_caja(
  p_empleado_id uuid, p_tipo text, p_monto numeric, p_motivo text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_corte_id uuid;
  v_id       uuid;
begin
  if not exists (select 1 from public.empleados where id = p_empleado_id and activo) then
    raise exception 'Empleado no válido';
  end if;

  if p_tipo not in ('entrada', 'retiro') then
    raise exception 'Tipo de movimiento no válido';
  end if;

  if p_monto is null or p_monto <= 0 then
    raise exception 'El monto debe ser mayor a cero';
  end if;

  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Escribe el motivo';
  end if;

  select id into v_corte_id from public.cortes_caja where estado = 'abierto' for update;
  if v_corte_id is null then
    raise exception 'La caja no está abierta';
  end if;

  insert into public.movimientos_caja (corte_id, tipo, monto, motivo, registrado_por)
  values (v_corte_id, p_tipo, round(p_monto, 2), trim(p_motivo), p_empleado_id)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'corte_id', v_corte_id);
end;
$function$;

create or replace function public.cerrar_caja(
  p_empleado_id uuid, p_efectivo_contado numeric, p_notas text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_corte    public.cortes_caja;
  v_efectivo numeric;
  v_tarjeta  numeric;
  v_entradas numeric;
  v_retiros  numeric;
  v_esperado numeric;
begin
  if not exists (select 1 from public.empleados where id = p_empleado_id and activo) then
    raise exception 'Empleado no válido';
  end if;

  if p_efectivo_contado is null or p_efectivo_contado < 0 then
    raise exception 'Anota el efectivo contado';
  end if;

  -- Bloquea el corte: un cobro que llegue a la vez espera y luego ya no encuentra caja abierta.
  select * into v_corte from public.cortes_caja where estado = 'abierto' for update;
  if not found then
    raise exception 'La caja no está abierta';
  end if;

  select coalesce(sum(monto) filter (where metodo_pago = 'efectivo'), 0),
         coalesce(sum(monto) filter (where metodo_pago <> 'efectivo'), 0)
    into v_efectivo, v_tarjeta
  from public.pagos_venta
  where corte_id = v_corte.id;

  select coalesce(sum(monto) filter (where tipo = 'entrada'), 0),
         coalesce(sum(monto) filter (where tipo = 'retiro'), 0)
    into v_entradas, v_retiros
  from public.movimientos_caja
  where corte_id = v_corte.id;

  v_esperado := v_corte.fondo_inicial + v_efectivo + v_entradas - v_retiros;

  update public.cortes_caja
     set estado            = 'cerrado',
         cerrado_por       = p_empleado_id,
         cerrado_at        = now(),
         ventas_efectivo   = v_efectivo,
         ventas_tarjeta    = v_tarjeta,
         entradas          = v_entradas,
         retiros           = v_retiros,
         efectivo_esperado = v_esperado,
         efectivo_contado  = round(p_efectivo_contado, 2),
         diferencia        = round(p_efectivo_contado, 2) - v_esperado,
         notas             = nullif(trim(p_notas), '')
   where id = v_corte.id;

  return jsonb_build_object(
    'id',                v_corte.id,
    'folio',             v_corte.folio,
    'fondo_inicial',     v_corte.fondo_inicial,
    'ventas_efectivo',   v_efectivo,
    'ventas_tarjeta',    v_tarjeta,
    'entradas',          v_entradas,
    'retiros',           v_retiros,
    'efectivo_esperado', v_esperado,
    'efectivo_contado',  round(p_efectivo_contado, 2),
    'diferencia',        round(p_efectivo_contado, 2) - v_esperado
  );
end;
$function$;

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
    raise exception 'No se recibió la forma de pago';
  end if;

  -- for share: cerrar_caja (for update) espera a que este cobro termine, y al reves.
  select id into v_corte_id from public.cortes_caja where estado = 'abierto' for share;
  if v_corte_id is null then
    raise exception 'La caja no está abierta: ábrela antes de cobrar';
  end if;

  perform 1 from public.ordenes where id = p_orden_id and estado = 'abierta' for update;
  if not found then
    raise exception 'La orden ya no está abierta';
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
      raise exception 'Método de pago no válido: %', coalesce(v_metodo, '(vacío)');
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
    raise exception 'Autorización no válida: se necesita el número y la contraseña de un administrador';
  end if;

  if not exists (select 1 from public.empleados where id = p_empleado_id and activo) then
    raise exception 'Empleado no válido';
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
         cancelada_por        = p_empleado_id,
         cancelacion_autorizo = v_admin,
         motivo_cancelacion   = p_motivo,
         detalle_cancelacion  = nullif(trim(p_detalle), '')
   where id = p_orden_id;

  return jsonb_build_object('folio', v_folio, 'autorizo', v_admin);
end;
$function$;

select 'anon puede insertar en pagos_venta' as problema
where has_table_privilege('anon', 'public.pagos_venta', 'INSERT')
union all
select 'anon puede ejecutar cobrar_items viejo'
where has_function_privilege('anon', 'public.cobrar_items(uuid, uuid[], text, uuid)', 'EXECUTE')
union all
select 'falta EXECUTE en ' || f
from unnest(array['abrir_caja(uuid, numeric)', 'registrar_movimiento_caja(uuid, text, numeric, text)',
                  'cerrar_caja(uuid, numeric, text)', 'cobrar_items_pagos(uuid, uuid[], jsonb, uuid)',
                  'cancelar_orden(uuid, uuid, text, text, text, text)']) as f
where not has_function_privilege('anon', 'public.' || f, 'EXECUTE')
union all
select 'quedan mensajes sin acento'
from pg_proc
where proname in ('abrir_caja', 'registrar_movimiento_caja', 'cerrar_caja', 'cobrar_items_pagos', 'cancelar_orden')
  and prosrc ~ '(no valido|no esta abierta|Autorizacion)';
