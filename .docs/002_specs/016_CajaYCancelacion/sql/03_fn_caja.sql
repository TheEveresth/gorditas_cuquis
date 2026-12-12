-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      016_CajaYCancelacion  Paso: 1
-- Proposito: abrir caja, registrar entradas y retiros, y hacer el corte.
-- Requiere:  01, 02
-- Rollback:  99_rollback_caja_y_cancelacion.sql
-- Verificar: la consulta del final lista las 3 funciones con EXECUTE para anon.

-- Las tres son security definer: las tablas de caja no tienen escritura directa (02).
-- p_empleado_id lo manda el navegador; se valida que exista y este activo, y queda como
-- registro de quien fue. No hay restriccion por rol (spec 016: cajero o admin).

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
    raise exception 'Empleado no valido';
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
    raise exception 'Empleado no valido';
  end if;

  if p_tipo not in ('entrada', 'retiro') then
    raise exception 'Tipo de movimiento no valido';
  end if;

  if p_monto is null or p_monto <= 0 then
    raise exception 'El monto debe ser mayor a cero';
  end if;

  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Escribe el motivo';
  end if;

  select id into v_corte_id from public.cortes_caja where estado = 'abierto' for update;
  if v_corte_id is null then
    raise exception 'La caja no esta abierta';
  end if;

  insert into public.movimientos_caja (corte_id, tipo, monto, motivo, registrado_por)
  values (v_corte_id, p_tipo, round(p_monto, 2), trim(p_motivo), p_empleado_id)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'corte_id', v_corte_id);
end;
$function$;

-- Esperado en caja = fondo + ventas en efectivo + entradas - retiros. Las ventas con
-- tarjeta se reportan aparte: ese dinero no esta en la caja.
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
    raise exception 'Empleado no valido';
  end if;

  if p_efectivo_contado is null or p_efectivo_contado < 0 then
    raise exception 'Anota el efectivo contado';
  end if;

  -- Bloquea el corte: un cobro que llegue a la vez espera y luego ya no encuentra caja abierta.
  select * into v_corte from public.cortes_caja where estado = 'abierto' for update;
  if not found then
    raise exception 'La caja no esta abierta';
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

revoke all on function public.abrir_caja(uuid, numeric) from public;
revoke all on function public.registrar_movimiento_caja(uuid, text, numeric, text) from public;
revoke all on function public.cerrar_caja(uuid, numeric, text) from public;

grant execute on function public.abrir_caja(uuid, numeric) to anon;
grant execute on function public.registrar_movimiento_caja(uuid, text, numeric, text) to anon;
grant execute on function public.cerrar_caja(uuid, numeric, text) to anon;

select routine_name, grantee, privilege_type
from information_schema.routine_privileges
where routine_schema = 'public' and grantee = 'anon'
  and routine_name in ('abrir_caja', 'registrar_movimiento_caja', 'cerrar_caja')
order by routine_name;
