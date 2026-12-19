-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      021_PermisosBase          Paso: 4
-- Proposito: cobrar y cerrar una cuenta pagada con el token de la sesion: el cajero sale de la
--            sesion y la base revisa el permiso.
-- Requiere:  02_fn_caja_con_token.sql
-- Rollback:  99_rollback_cobro_con_token.sql
-- Verificar: la consulta del final.

-- Igual que en el paso 3: nombres nuevos que sacan el empleado del token y llaman a la funcion
-- de siempre, sin copiar su logica. Las viejas siguen con EXECUTE para anon hasta el paso 7.

-- 1. Interna: como sesion_con_permiso, pero basta con tener UNO de los permisos. La usa
--    cerrar_orden_pagada_sesion (la llaman Cobro y Nueva orden) y la usara la captura (paso 6).
create or replace function public.sesion_con_alguno(p_token uuid, p_permisos text[])
returns uuid
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_empleado uuid;
  v_permisos text[];
  v_nombres  text;
begin
  select s.empleado_id into v_empleado
    from public.sesiones_empleado s
   where s.token = p_token
     and s.cerrada_at is null
     and s.expira_at > now();

  v_permisos := case when v_empleado is null then '{}'::text[]
                     else public.permisos_de_empleado(v_empleado) end;

  if cardinality(v_permisos) = 0 then
    raise exception 'Tu sesión venció: vuelve a entrar';
  end if;

  if not (v_permisos && p_permisos) then
    select string_agg('"' || coalesce(p.nombre, x.clave) || '"', ' o ')
      into v_nombres
      from unnest(p_permisos) as x(clave)
      left join public.permisos p on p.clave = x.clave;
    raise exception 'Tu usuario no tiene el permiso %', v_nombres;
  end if;

  return v_empleado;
end;
$$;

revoke all on function public.sesion_con_alguno(uuid, text[]) from public, anon, authenticated;

-- 2. Cobro: permiso `cobro`. El cajero que se guarda en pagos_venta.cobrado_por es el de la sesion.
create or replace function public.cobrar_items_pagos_sesion(
  p_token uuid, p_orden_id uuid, p_item_ids uuid[], p_pagos jsonb)
returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_empleado uuid := public.sesion_con_permiso(p_token, 'cobro');
begin
  return public.cobrar_items_pagos(p_orden_id, p_item_ids, p_pagos, v_empleado);
end;
$$;

-- 3. Cerrar una cuenta ya pagada: `cobro` o `nueva_orden` (Nueva orden la cierra al quitar lo
--    ultimo que faltaba por pagar).
create or replace function public.cerrar_orden_pagada_sesion(p_token uuid, p_orden_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public.sesion_con_alguno(p_token, array['cobro', 'nueva_orden']);
  return public.cerrar_orden_pagada(p_orden_id);
end;
$$;

revoke all on function public.cobrar_items_pagos_sesion(uuid, uuid, uuid[], jsonb) from public, authenticated;
revoke all on function public.cerrar_orden_pagada_sesion(uuid, uuid) from public, authenticated;
grant execute on function public.cobrar_items_pagos_sesion(uuid, uuid, uuid[], jsonb) to anon;
grant execute on function public.cerrar_orden_pagada_sesion(uuid, uuid) to anon;

notify pgrst, 'reload schema';

-- Verificacion (solo lectura): tres filas, prosecdef = true, search_path=public.
-- sesion_con_alguno: solo postgres=X. Las otras dos: postgres=X y anon=X, sin authenticated.
select p.proname, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef,
       array_to_string(p.proconfig, ',') as config, array_to_string(p.proacl, ' | ') as permisos
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('sesion_con_alguno', 'cobrar_items_pagos_sesion', 'cerrar_orden_pagada_sesion')
order by 1;
