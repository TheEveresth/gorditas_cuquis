-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      021_PermisosBase          Paso: 3
-- Proposito: abrir caja, entradas y retiros y el corte con el token de la sesion: el autor sale
--            de la sesion y la base revisa el permiso (caja_corte, caja_movimientos).
-- Requiere:  01_rls_quitar_privilegios_de_mas.sql
-- Rollback:  99_rollback_caja_con_token.sql
-- Verificar: la consulta del final; las tres *_sesion con EXECUTE para anon.

-- Nombres nuevos: abrir_caja(p_token uuid, p_fondo numeric) chocaria con la firma actual
-- (uuid, numeric). Las de p_empleado_id NO se tocan aqui: un navegador con archivos viejos
-- sigue funcionando. Se les quita el EXECUTE de anon en el paso 7.
-- Las nuevas no repiten la logica: sacan el empleado del token y llaman a la de siempre. Como
-- son security definer de postgres, la llamada interna sigue sirviendo despues del paso 7.

create or replace function public.abrir_caja_sesion(p_token uuid, p_fondo numeric)
returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_empleado uuid := public.sesion_con_permiso(p_token, 'caja_corte');
begin
  return public.abrir_caja(v_empleado, p_fondo);
end;
$$;

create or replace function public.registrar_movimiento_caja_sesion(
  p_token uuid, p_tipo text, p_monto numeric, p_motivo text)
returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_empleado uuid := public.sesion_con_permiso(p_token, 'caja_movimientos');
begin
  return public.registrar_movimiento_caja(v_empleado, p_tipo, p_monto, p_motivo);
end;
$$;

create or replace function public.cerrar_caja_sesion(
  p_token uuid, p_efectivo_contado numeric, p_notas text default null)
returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_empleado uuid := public.sesion_con_permiso(p_token, 'caja_corte');
begin
  -- Devuelve tambien quien cerro, para que la pantalla no lo suponga.
  return public.cerrar_caja(v_empleado, p_efectivo_contado, p_notas)
         || jsonb_build_object('cerrado_por', v_empleado);
end;
$$;

revoke all on function public.abrir_caja_sesion(uuid, numeric) from public, authenticated;
revoke all on function public.registrar_movimiento_caja_sesion(uuid, text, numeric, text) from public, authenticated;
revoke all on function public.cerrar_caja_sesion(uuid, numeric, text) from public, authenticated;
grant execute on function public.abrir_caja_sesion(uuid, numeric) to anon;
grant execute on function public.registrar_movimiento_caja_sesion(uuid, text, numeric, text) to anon;
grant execute on function public.cerrar_caja_sesion(uuid, numeric, text) to anon;

-- Que PostgREST vea las funciones nuevas sin esperar.
notify pgrst, 'reload schema';

-- Verificacion (solo lectura): tres filas, prosecdef = true, search_path=public,
-- y permisos con anon=X y sin authenticated.
select p.proname, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef,
       array_to_string(p.proconfig, ',') as config, array_to_string(p.proacl, ' | ') as permisos
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('abrir_caja_sesion', 'registrar_movimiento_caja_sesion', 'cerrar_caja_sesion')
order by 1;
