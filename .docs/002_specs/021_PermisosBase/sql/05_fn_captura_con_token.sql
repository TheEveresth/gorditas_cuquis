-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      021_PermisosBase          Paso: 6
-- Proposito: capturar y editar ordenes con el token de la sesion. La base pone el empleado, el
--            precio de cada renglon y los totales de la orden; el navegador ya no los manda.
-- Requiere:  03_fn_cobro_con_token.sql (sesion_con_alguno)
-- Rollback:  99_rollback_captura_con_token.sql
-- Verificar: las consultas del final.

-- Dos funciones publicas:
--   crear_orden_sesion  (Nueva orden)            permiso nueva_orden
--   editar_orden_sesion (editar orden y Cobro)   permiso nueva_orden o cobro
-- Cada una es UNA transaccion: si algo falla no se guarda nada (antes, la orden podia quedar a
-- medias). Las escrituras directas de anon a ordenes y orden_* se retiran en el paso 7.
--
-- Formato de un renglon (p_item):
--   del catalogo:  { "producto_id": uuid, "cantidad": n, "notas": text,
--                    "seleccion": { "tortilla": [uuid], "guiso": [uuid, ...], "extra": [] } }
--   producto rapido (fuera del catalogo): { "nombre": text, "precio": n, "cantidad": n, "notas": text }
-- Un paquete: { "paquete_id": uuid } para uno que ya existe, o { "nombre": text } para uno nuevo,
-- con "items": [p_item, ...].

-- 1. Interna: precio de un producto del catalogo con lo que lleva. Es la misma regla de
--    gorditas.armarPrecio (js/core/gordita.js); si se cambia una, se cambia la otra:
--    - por grupo, en el orden de modificador_grupos.orden, se respetan minimo y maximo;
--    - con dos o mas del mismo grupo y precio_combinada > 0, se cobra la combinada una vez EN
--      LUGAR de los precio_delta; salvo que sean exactamente dos y formen una pareja de
--      modificador_excepciones, que no cobra nada;
--    - si no, cada modificador cobra su precio_delta.
--    Devuelve { precio, modificadores: [{ modificador_id, nombre, precio_delta }] }.
create or replace function public.precio_renglon(p_producto_id uuid, p_seleccion jsonb)
returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_producto   public.productos%rowtype;
  v_grupos     text[];
  v_clave      text;
  v_nombre     text;
  v_minimo     integer;
  v_maximo     integer;
  v_combinada  numeric;
  v_lista      jsonb;
  v_ids        uuid[];
  v_n          integer;
  v_cobra_comb boolean;
  v_mods       jsonb := '[]'::jsonb;
  v_precio     numeric;
begin
  select * into v_producto from public.productos where id = p_producto_id;

  if not found or not coalesce(v_producto.activo, false) then
    raise exception 'Un producto ya no está en el catálogo: actualiza la pantalla';
  end if;

  v_grupos := coalesce(v_producto.grupos_modificadores, '{}'::text[]);
  v_precio := v_producto.precio_venta;

  if p_seleccion is not null and jsonb_typeof(p_seleccion) not in ('object', 'null') then
    raise exception 'La selección de la gordita no es válida';
  end if;

  -- Nada de un grupo que el producto no lleva.
  if exists (
    select 1 from jsonb_each(coalesce(nullif(p_seleccion, 'null'::jsonb), '{}'::jsonb)) e
     where not (e.key = any(v_grupos))
       and jsonb_typeof(e.value) = 'array' and jsonb_array_length(e.value) > 0
  ) then
    raise exception 'El producto % no lleva esas opciones', v_producto.nombre;
  end if;

  for v_clave in
    select g.clave
      from unnest(v_grupos) with ordinality as g(clave, pos)
      left join public.modificador_grupos mg on mg.clave = g.clave
     order by coalesce(mg.orden, 0), g.pos
  loop
    select mg.nombre, mg.minimo, mg.maximo, mg.precio_combinada
      into v_nombre, v_minimo, v_maximo, v_combinada
      from public.modificador_grupos mg where mg.clave = v_clave;

    v_nombre    := coalesce(v_nombre, v_clave);
    v_minimo    := coalesce(v_minimo, 0);
    v_combinada := coalesce(v_combinada, 0);

    v_lista := p_seleccion -> v_clave;
    if v_lista is null or jsonb_typeof(v_lista) = 'null' then
      v_lista := '[]'::jsonb;
    elsif jsonb_typeof(v_lista) <> 'array' then
      raise exception 'La selección de % no es válida', lower(v_nombre);
    end if;

    select coalesce(array_agg(x.valor::uuid order by x.pos), '{}'::uuid[])
      into v_ids
      from jsonb_array_elements_text(v_lista) with ordinality as x(valor, pos);

    v_n := cardinality(v_ids);

    if v_n <> (select count(distinct i) from unnest(v_ids) as i) then
      raise exception 'Una opción de % va repetida', lower(v_nombre);
    end if;

    if v_n <> (select count(*) from public.modificadores m
                where m.id = any(v_ids) and m.grupo = v_clave and m.activo) then
      raise exception 'Una opción de % ya no está disponible: actualiza la pantalla', lower(v_nombre);
    end if;

    if v_n < v_minimo then
      raise exception 'Elige %', lower(v_nombre);
    end if;

    if v_maximo is not null and v_n > v_maximo then
      raise exception 'Máximo % de %', v_maximo, lower(v_nombre);
    end if;

    v_cobra_comb := v_n >= 2 and v_combinada > 0;

    select v_mods || coalesce(jsonb_agg(jsonb_build_object(
             'modificador_id', m.id,
             'nombre',         m.nombre,
             'precio_delta',   case when v_cobra_comb then 0 else m.precio_delta end
           ) order by t.pos), '[]'::jsonb),
           v_precio + coalesce(sum(case when v_cobra_comb then 0 else m.precio_delta end), 0)
      into v_mods, v_precio
      from unnest(v_ids) with ordinality as t(id, pos)
      join public.modificadores m on m.id = t.id;

    if v_cobra_comb and not (
      v_n = 2 and exists (
        select 1 from public.modificador_excepciones e
         where (e.modificador_id = v_ids[1] and e.con_modificador_id = v_ids[2])
            or (e.modificador_id = v_ids[2] and e.con_modificador_id = v_ids[1]))
    ) then
      v_mods   := v_mods || jsonb_build_array(jsonb_build_object(
                    'modificador_id', null, 'nombre', 'Combinada', 'precio_delta', v_combinada));
      v_precio := v_precio + v_combinada;
    end if;
  end loop;

  return jsonb_build_object('precio', round(v_precio, 2), 'modificadores', v_mods);
end;
$$;

-- 2. Interna: guarda un renglon (y lo que lleva) en un paquete de la orden. Devuelve su id.
create or replace function public.insertar_renglon(p_orden_id uuid, p_paquete_id uuid, p_item jsonb)
returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare
  v_cantidad numeric;
  v_notas    text;
  v_nombre   text;
  v_precio   numeric;
  v_calculo  jsonb;
  v_id       uuid;
begin
  if p_item is null or jsonb_typeof(p_item) <> 'object' then
    raise exception 'Un producto no se recibió completo';
  end if;

  v_cantidad := (p_item ->> 'cantidad')::numeric;
  if v_cantidad is null or v_cantidad < 1 or v_cantidad > 999 or v_cantidad <> trunc(v_cantidad) then
    raise exception 'La cantidad debe ser un número entero de 1 a 999';
  end if;

  v_notas := nullif(btrim(p_item ->> 'notas'), '');

  if nullif(p_item ->> 'producto_id', '') is not null then
    v_calculo := public.precio_renglon((p_item ->> 'producto_id')::uuid, p_item -> 'seleccion');

    insert into public.orden_items
      (orden_id, paquete_id, producto_id, nombre_personalizado, cantidad, precio_unitario, notas, pagado)
    values
      (p_orden_id, p_paquete_id, (p_item ->> 'producto_id')::uuid, null, v_cantidad,
       (v_calculo ->> 'precio')::numeric, v_notas, false)
    returning id into v_id;

    insert into public.orden_item_modificadores (orden_item_id, modificador_id, nombre, precio_delta)
    select v_id, nullif(m ->> 'modificador_id', '')::uuid, m ->> 'nombre', (m ->> 'precio_delta')::numeric
      from jsonb_array_elements(v_calculo -> 'modificadores') as m;
  else
    -- Producto rapido: el precio lo escribe el cajero, es la razon de ser del producto rapido.
    v_nombre := nullif(regexp_replace(btrim(p_item ->> 'nombre'), '\s+', ' ', 'g'), '');
    v_precio := round((p_item ->> 'precio')::numeric, 2);

    if v_nombre is null or length(v_nombre) > 120 then
      raise exception 'Escribe el nombre del producto (hasta 120 letras)';
    end if;

    if v_precio is null or v_precio <= 0 or v_precio > 99999 then
      raise exception 'El precio del producto % no es válido', v_nombre;
    end if;

    insert into public.orden_items
      (orden_id, paquete_id, producto_id, nombre_personalizado, cantidad, precio_unitario, notas, pagado)
    values
      (p_orden_id, p_paquete_id, null, v_nombre, v_cantidad, v_precio, v_notas, false)
    returning id into v_id;
  end if;

  return v_id;
end;
$$;

-- 3. Interna: guarda paquetes nuevos o renglones nuevos en paquetes que ya existen.
--    Devuelve { paquetes: [{ id, nombre, nuevo }], renglones: n }, en el orden recibido.
create or replace function public.agregar_paquetes(p_orden_id uuid, p_paquetes jsonb)
returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_paquete    jsonb;
  v_item       jsonb;
  v_paquete_id uuid;
  v_nombre     text;
  v_nuevo      boolean;
  v_lista      jsonb := '[]'::jsonb;
  v_renglones  integer := 0;
begin
  if p_paquetes is null or jsonb_typeof(p_paquetes) = 'null' then
    return jsonb_build_object('paquetes', v_lista, 'renglones', 0);
  end if;

  if jsonb_typeof(p_paquetes) <> 'array' then
    raise exception 'Los paquetes no se recibieron completos';
  end if;

  for v_paquete in select value from jsonb_array_elements(p_paquetes) loop
    v_nuevo := nullif(v_paquete ->> 'paquete_id', '') is null;

    if v_nuevo then
      v_nombre := nullif(btrim(v_paquete ->> 'nombre'), '');
      if v_nombre is null or length(v_nombre) > 60 then
        raise exception 'Un paquete no tiene nombre';
      end if;

      insert into public.orden_paquetes (orden_id, nombre)
      values (p_orden_id, v_nombre)
      returning id into v_paquete_id;
    else
      select id, nombre into v_paquete_id, v_nombre
        from public.orden_paquetes
       where id = (v_paquete ->> 'paquete_id')::uuid and orden_id = p_orden_id;

      if v_paquete_id is null then
        raise exception 'Un paquete ya no está en la orden: actualiza la pantalla';
      end if;
    end if;

    if jsonb_typeof(coalesce(v_paquete -> 'items', '[]'::jsonb)) <> 'array' then
      raise exception 'Los productos de % no se recibieron completos', v_nombre;
    end if;

    for v_item in select value from jsonb_array_elements(coalesce(v_paquete -> 'items', '[]'::jsonb)) loop
      perform public.insertar_renglon(p_orden_id, v_paquete_id, v_item);
      v_renglones := v_renglones + 1;
    end loop;

    v_lista := v_lista || jsonb_build_array(
      jsonb_build_object('id', v_paquete_id, 'nombre', v_nombre, 'nuevo', v_nuevo));
  end loop;

  return jsonb_build_object('paquetes', v_lista, 'renglones', v_renglones);
end;
$$;

-- 4. Interna: subtotal y total de la orden, de sus renglones (cobrados o no).
create or replace function public.recalcular_totales_orden(p_orden_id uuid)
returns void
language plpgsql security definer set search_path to 'public' as $$
declare
  v_subtotal numeric;
begin
  select round(coalesce(sum(cantidad * precio_unitario), 0), 2)
    into v_subtotal
    from public.orden_items where orden_id = p_orden_id;

  update public.ordenes
     set subtotal = v_subtotal,
         total    = v_subtotal - coalesce(descuento, 0)
   where id = p_orden_id;
end;
$$;

-- 5. Nueva orden. p_orden: { tipo, mesa_id, nombre_cliente, telefono_cliente, excepciones, notas }.
--    El empleado sale de la sesion; el estado de preparacion, del tipo (mesa: pendiente; para
--    llevar: en_produccion). Devuelve la orden guardada.
create or replace function public.crear_orden_sesion(p_token uuid, p_orden jsonb, p_paquetes jsonb)
returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_empleado uuid := public.sesion_con_permiso(p_token, 'nueva_orden');
  v_tipo     text := p_orden ->> 'tipo';
  v_nombre   text := nullif(regexp_replace(btrim(p_orden ->> 'nombre_cliente'), '\s+', ' ', 'g'), '');
  v_mesa     uuid;
  v_orden    public.ordenes%rowtype;
  v_agregado jsonb;
begin
  if v_tipo is null or v_tipo not in ('local', 'para_llevar') then
    raise exception 'Elige si la orden es para comer aquí o para llevar';
  end if;

  if v_nombre is null then
    raise exception 'Ingresa el nombre del cliente';
  end if;

  if v_tipo = 'local' then
    select id into v_mesa from public.mesas
     where id = nullif(p_orden ->> 'mesa_id', '')::uuid and activa;
    if v_mesa is null then
      raise exception 'Selecciona una mesa';
    end if;
  end if;

  insert into public.ordenes
    (mesa_id, empleado_id, tipo, estado, estado_preparacion, referencia, nombre_cliente,
     telefono_cliente, excepciones, notas, subtotal, descuento, total)
  values
    (v_mesa, v_empleado, v_tipo, 'abierta',
     case when v_tipo = 'local' then 'pendiente' else 'en_produccion' end,
     v_nombre, v_nombre,
     nullif(btrim(p_orden ->> 'telefono_cliente'), ''),
     nullif(btrim(p_orden ->> 'excepciones'), ''),
     nullif(btrim(p_orden ->> 'notas'), ''),
     0, 0, 0)
  returning * into v_orden;

  v_agregado := public.agregar_paquetes(v_orden.id, p_paquetes);

  if (v_agregado ->> 'renglones')::integer = 0 then
    raise exception 'Agrega al menos un producto';
  end if;

  perform public.recalcular_totales_orden(v_orden.id);

  select * into v_orden from public.ordenes where id = v_orden.id;
  return to_jsonb(v_orden);
end;
$$;

-- 6. Editar una orden abierta (Nueva orden en modo edicion, y Cobro). p_cambios, todo opcional:
--    { "datos":              { nombre_cliente, telefono_cliente, excepciones, notas, mesa_id },
--      "eliminar":           [item_id],
--      "cantidades":         [{ item_id, cantidad }],
--      "descartar_paquetes": [paquete_id],
--      "nuevos":             [paquete],
--      "volver_a_preparar":  true }
--    Lo cobrado no se toca. En una orden servida (servido o listo) solo se agrega o se suma: lo
--    demas se cancela con autorizacion (cancelar_pedido). Con "volver_a_preparar", si se agrego o
--    se sumo algo a una orden servida, vuelve a pendiente (mesa) o en_produccion (para llevar).
--    Devuelve { orden, paquetes: [{ id, nombre, nuevo }], conservados: [paquete_id] }; un paquete
--    con renglones cobrados se queda (solo pierde lo pendiente) y va en "conservados".
create or replace function public.editar_orden_sesion(p_token uuid, p_orden_id uuid, p_cambios jsonb)
returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_empleado    uuid := public.sesion_con_alguno(p_token, array['nueva_orden', 'cobro']);
  v_orden       public.ordenes%rowtype;
  v_servida     boolean;
  v_agrego      boolean := false;
  v_cambios     jsonb := coalesce(nullif(p_cambios, 'null'::jsonb), '{}'::jsonb);
  v_datos       jsonb;
  v_nombre      text;
  v_mesa        uuid;
  v_id          uuid;
  v_fila        jsonb;
  v_cantidad    numeric;
  v_item        public.orden_items%rowtype;
  v_quedan      integer;
  v_conservados jsonb := '[]'::jsonb;
  v_agregado    jsonb;
begin
  select * into v_orden from public.ordenes where id = p_orden_id for update;

  if not found or v_orden.estado <> 'abierta' then
    raise exception 'La orden ya no está abierta: no se guardó el cambio';
  end if;

  if jsonb_typeof(v_cambios) <> 'object' then
    raise exception 'Los cambios no se recibieron completos';
  end if;

  v_servida := v_orden.estado_preparacion in ('servido', 'listo', 'entregado');

  -- Datos del cliente y mesa.
  v_datos := v_cambios -> 'datos';
  if v_datos is not null and jsonb_typeof(v_datos) = 'object' then
    v_nombre := nullif(regexp_replace(btrim(v_datos ->> 'nombre_cliente'), '\s+', ' ', 'g'), '');
    if v_nombre is null then
      raise exception 'Ingresa el nombre del cliente';
    end if;

    v_mesa := v_orden.mesa_id;
    if v_orden.tipo = 'local' and nullif(v_datos ->> 'mesa_id', '') is not null then
      select id into v_mesa from public.mesas where id = (v_datos ->> 'mesa_id')::uuid and activa;
      if v_mesa is null then
        raise exception 'Selecciona una mesa';
      end if;
    end if;

    update public.ordenes
       set referencia       = v_nombre,
           nombre_cliente   = v_nombre,
           telefono_cliente = nullif(btrim(v_datos ->> 'telefono_cliente'), ''),
           excepciones      = nullif(btrim(v_datos ->> 'excepciones'), ''),
           notas            = nullif(btrim(v_datos ->> 'notas'), ''),
           mesa_id          = v_mesa
     where id = p_orden_id;
  end if;

  -- Renglones que se quitan.
  for v_id in select value::uuid from jsonb_array_elements_text(coalesce(v_cambios -> 'eliminar', '[]'::jsonb)) loop
    select * into v_item from public.orden_items where id = v_id and orden_id = p_orden_id for update;

    if not found then
      raise exception 'Un producto ya no está en la orden: actualiza la pantalla';
    end if;
    if coalesce(v_item.pagado, false) then
      raise exception 'Un producto ya está cobrado: no se puede quitar';
    end if;
    if v_servida then
      raise exception 'La orden ya se sirvió: solo se pueden agregar productos';
    end if;

    delete from public.orden_items where id = v_id;
  end loop;

  -- Cantidades.
  for v_fila in select value from jsonb_array_elements(coalesce(v_cambios -> 'cantidades', '[]'::jsonb)) loop
    v_cantidad := (v_fila ->> 'cantidad')::numeric;

    if v_cantidad is null or v_cantidad < 1 or v_cantidad > 999 or v_cantidad <> trunc(v_cantidad) then
      raise exception 'La cantidad debe ser un número entero de 1 a 999';
    end if;

    select * into v_item from public.orden_items
     where id = (v_fila ->> 'item_id')::uuid and orden_id = p_orden_id for update;

    if not found then
      raise exception 'Un producto ya no está en la orden: actualiza la pantalla';
    end if;
    if coalesce(v_item.pagado, false) then
      raise exception 'Un producto ya está cobrado: no se puede cambiar';
    end if;
    if v_servida and v_cantidad < v_item.cantidad then
      raise exception 'La orden ya se sirvió: solo se pueden agregar productos';
    end if;

    if v_cantidad > v_item.cantidad then
      v_agrego := true;
    end if;

    update public.orden_items set cantidad = v_cantidad where id = v_item.id;
  end loop;

  -- Paquetes que se descartan: se borra lo pendiente; si quedo algo cobrado, el paquete se queda
  -- (la llave de orden_items es "on delete set null" y lo cobrado quedaria sin paquete).
  for v_id in select value::uuid from jsonb_array_elements_text(coalesce(v_cambios -> 'descartar_paquetes', '[]'::jsonb)) loop
    perform 1 from public.orden_paquetes where id = v_id and orden_id = p_orden_id for update;
    if not found then
      raise exception 'Un paquete ya no está en la orden: actualiza la pantalla';
    end if;

    if v_servida and exists (select 1 from public.orden_items
                              where paquete_id = v_id and coalesce(pagado, false) = false) then
      raise exception 'La orden ya se sirvió: solo se pueden agregar productos';
    end if;

    delete from public.orden_items where paquete_id = v_id and coalesce(pagado, false) = false;

    select count(*) into v_quedan from public.orden_items where paquete_id = v_id;
    if v_quedan > 0 then
      v_conservados := v_conservados || to_jsonb(v_id);
    else
      delete from public.orden_paquetes where id = v_id;
    end if;
  end loop;

  -- Lo nuevo.
  v_agregado := public.agregar_paquetes(p_orden_id, v_cambios -> 'nuevos');
  if (v_agregado ->> 'renglones')::integer > 0 then
    v_agrego := true;
  end if;

  if v_agrego and coalesce((v_cambios ->> 'volver_a_preparar')::boolean, false)
     and v_orden.estado_preparacion in ('servido', 'listo') then
    update public.ordenes
       set estado_preparacion = case when v_orden.tipo = 'local' then 'pendiente' else 'en_produccion' end
     where id = p_orden_id;
  end if;

  perform public.recalcular_totales_orden(p_orden_id);

  select * into v_orden from public.ordenes where id = p_orden_id;

  return jsonb_build_object(
    'orden',       to_jsonb(v_orden),
    'paquetes',    v_agregado -> 'paquetes',
    'conservados', v_conservados,
    'editado_por', v_empleado
  );
end;
$$;

revoke all on function public.precio_renglon(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.insertar_renglon(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.agregar_paquetes(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.recalcular_totales_orden(uuid) from public, anon, authenticated;

revoke all on function public.crear_orden_sesion(uuid, jsonb, jsonb) from public, authenticated;
revoke all on function public.editar_orden_sesion(uuid, uuid, jsonb) from public, authenticated;
grant execute on function public.crear_orden_sesion(uuid, jsonb, jsonb) to anon;
grant execute on function public.editar_orden_sesion(uuid, uuid, jsonb) to anon;

notify pgrst, 'reload schema';

-- Verificacion 1 (solo lectura): seis filas, prosecdef = true, search_path=public.
-- Las cuatro internas: solo postgres=X. crear_orden_sesion y editar_orden_sesion: postgres=X y
-- anon=X, sin authenticated.
select p.proname, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef,
       array_to_string(p.proconfig, ',') as config, array_to_string(p.proacl, ' | ') as permisos
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('precio_renglon', 'insertar_renglon', 'agregar_paquetes',
                    'recalcular_totales_orden', 'crear_orden_sesion', 'editar_orden_sesion')
order by 1;

-- Verificacion 2 (solo lectura; precio_renglon no escribe): los casos de reglas-negocio.md.
-- La columna "esperado" debe coincidir con "precio" en todas las filas.
with g as (select id from public.productos where nombre = 'Gordita'),
     m as (select grupo, nombre, id from public.modificadores),
     id_de as (select grupo, nombre, id::text as id from m),
     casos(caso, esperado, seleccion) as (values
  ('Pura de rajas, maíz',            14, jsonb_build_object('tortilla', jsonb_build_array((select id from id_de where grupo='tortilla' and nombre ilike 'ma%z')), 'guiso', jsonb_build_array((select id from id_de where grupo='guiso' and nombre='Rajas')))),
  ('Pura de rajas, harina',          15, jsonb_build_object('tortilla', jsonb_build_array((select id from id_de where grupo='tortilla' and nombre='Harina')), 'guiso', jsonb_build_array((select id from id_de where grupo='guiso' and nombre='Rajas')))),
  ('Puro queso (comisión)',          16, jsonb_build_object('tortilla', jsonb_build_array((select id from id_de where grupo='tortilla' and nombre ilike 'ma%z')), 'guiso', jsonb_build_array((select id from id_de where grupo='guiso' and nombre='Queso')))),
  ('Puro queso con pico de gallo',   18, jsonb_build_object('tortilla', jsonb_build_array((select id from id_de where grupo='tortilla' and nombre ilike 'ma%z')), 'guiso', jsonb_build_array((select id from id_de where grupo='guiso' and nombre='Queso')), 'extra', jsonb_build_array((select id from id_de where grupo='extra' and nombre ilike 'pico%')))),
  ('Combinada chicharrón y queso',   16, jsonb_build_object('tortilla', jsonb_build_array((select id from id_de where grupo='tortilla' and nombre ilike 'ma%z')), 'guiso', jsonb_build_array((select id from id_de where grupo='guiso' and nombre ilike 'chicharr%n'), (select id from id_de where grupo='guiso' and nombre='Queso')))),
  ('Pareja rajas + frijoles rojos',  14, jsonb_build_object('tortilla', jsonb_build_array((select id from id_de where grupo='tortilla' and nombre ilike 'ma%z')), 'guiso', jsonb_build_array((select id from id_de where grupo='guiso' and nombre='Rajas'), (select id from id_de where grupo='guiso' and nombre='Frijoles Rojos')))),
  ('Pareja + tercer guiso',          16, jsonb_build_object('tortilla', jsonb_build_array((select id from id_de where grupo='tortilla' and nombre ilike 'ma%z')), 'guiso', jsonb_build_array((select id from id_de where grupo='guiso' and nombre='Rajas'), (select id from id_de where grupo='guiso' and nombre='Frijoles Rojos'), (select id from id_de where grupo='guiso' and nombre='Queso')))),
  ('Tres guisos, harina',            17, jsonb_build_object('tortilla', jsonb_build_array((select id from id_de where grupo='tortilla' and nombre='Harina')), 'guiso', jsonb_build_array((select id from id_de where grupo='guiso' and nombre='Rajas'), (select id from id_de where grupo='guiso' and nombre='Frijoles Rojos'), (select id from id_de where grupo='guiso' and nombre='Queso'))))
)
select c.caso, c.esperado,
       (public.precio_renglon((select id from g), c.seleccion) ->> 'precio')::numeric as precio,
       public.precio_renglon((select id from g), c.seleccion) -> 'modificadores' as lleva
from casos c;
