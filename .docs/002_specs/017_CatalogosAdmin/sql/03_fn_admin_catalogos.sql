-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      017_CatalogosAdmin    Paso: 1
-- Proposito: alta y cambio de productos, categorias, modificadores de la gordita, precio de la
--            combinada, parejas sin comision y mesas, solo con un token de admin.
-- Requiere:  01, 02
-- Rollback:  99_rollback_catalogos_admin.sql
-- Verificar: la consulta del final lista las 7 funciones con EXECUTE para anon.

-- Patron comun: p_id nulo = alta; con valor = cambio. Nada se borra (las ordenes citan estos
-- registros); se desactiva. Cada cambio deja un renglon en bitacora_catalogos.
-- Los textos de error se muestran tal cual en la pantalla.

-- ---------------------------------------------------------------- productos
create or replace function public.admin_guardar_producto(
  p_token uuid, p_id uuid, p_nombre text, p_categoria_id uuid,
  p_precio_venta numeric, p_precio_empleado numeric, p_activo boolean
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin  uuid := public.admin_de_sesion(p_token);
  v_nombre text := regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
  v_activo boolean := coalesce(p_activo, true);
  v_antes  public.productos;
  v_id     uuid;
begin
  if v_nombre = '' then
    raise exception 'Escribe el nombre del producto';
  end if;

  if not exists (select 1 from public.categorias where id = p_categoria_id) then
    raise exception 'Elige una categoría';
  end if;

  if p_precio_venta is null or p_precio_venta < 0
     or p_precio_empleado is null or p_precio_empleado < 0 then
    raise exception 'Los precios no pueden estar vacíos ni ser negativos';
  end if;

  if v_activo and exists (
    select 1 from public.productos
     where activo and lower(nombre) = lower(v_nombre)
       and id is distinct from p_id
  ) then
    raise exception 'Ya hay un producto activo que se llama "%"', v_nombre;
  end if;

  if p_id is null then
    insert into public.productos (nombre, categoria_id, precio_venta, precio_empleado, activo)
    values (v_nombre, p_categoria_id, round(p_precio_venta, 2), round(p_precio_empleado, 2), v_activo)
    returning id into v_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, despues)
    select v_admin, 'productos', v_id::text, 'alta', to_jsonb(p)
      from public.productos p where p.id = v_id;
  else
    select * into v_antes from public.productos where id = p_id for update;
    if not found then
      raise exception 'El producto ya no existe';
    end if;

    update public.productos
       set nombre          = v_nombre,
           categoria_id    = p_categoria_id,
           precio_venta    = round(p_precio_venta, 2),
           precio_empleado = round(p_precio_empleado, 2),
           activo          = v_activo
     where id = p_id;
    v_id := p_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, antes, despues)
    select v_admin, 'productos', v_id::text, 'cambio', to_jsonb(v_antes), to_jsonb(p)
      from public.productos p where p.id = v_id;
  end if;

  return v_id;
end;
$function$;

revoke all on function public.admin_guardar_producto(uuid, uuid, text, uuid, numeric, numeric, boolean) from public;
grant execute on function public.admin_guardar_producto(uuid, uuid, text, uuid, numeric, numeric, boolean) to anon;

-- ---------------------------------------------------------------- categorias
-- Un solo nivel: una subcategoria cuelga de una principal, y una categoria con hijas no puede
-- volverse subcategoria.
create or replace function public.admin_guardar_categoria(
  p_token uuid, p_id uuid, p_nombre text, p_padre_id uuid, p_activa boolean
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin     uuid := public.admin_de_sesion(p_token);
  v_nombre    text := regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
  v_activa    boolean := coalesce(p_activa, true);
  v_antes     public.categorias;
  v_id        uuid;
  v_productos integer;
begin
  if v_nombre = '' then
    raise exception 'Escribe el nombre de la categoría';
  end if;

  if exists (select 1 from public.categorias
              where lower(nombre) = lower(v_nombre) and id is distinct from p_id) then
    raise exception 'Ya existe una categoría que se llama "%"', v_nombre;
  end if;

  if p_padre_id is not null then
    if p_padre_id = p_id then
      raise exception 'Una categoría no puede colgar de sí misma';
    end if;
    if not exists (select 1 from public.categorias where id = p_padre_id and padre_id is null) then
      raise exception 'Solo se puede colgar de una categoría principal';
    end if;
    if p_id is not null and exists (select 1 from public.categorias where padre_id = p_id) then
      raise exception 'Esta categoría tiene subcategorías: no puede volverse subcategoría';
    end if;
  end if;

  if p_id is not null and not v_activa then
    select count(*) into v_productos
      from public.productos where categoria_id = p_id and activo;
    if v_productos > 0 then
      raise exception 'Tiene % productos activos: muévelos o desactívalos primero', v_productos;
    end if;
    if exists (select 1 from public.categorias where padre_id = p_id and activa) then
      raise exception 'Tiene subcategorías activas: desactívalas primero';
    end if;
  end if;

  if p_id is null then
    insert into public.categorias (nombre, padre_id, activa)
    values (v_nombre, p_padre_id, v_activa)
    returning id into v_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, despues)
    select v_admin, 'categorias', v_id::text, 'alta', to_jsonb(c)
      from public.categorias c where c.id = v_id;
  else
    select * into v_antes from public.categorias where id = p_id for update;
    if not found then
      raise exception 'La categoría ya no existe';
    end if;

    update public.categorias
       set nombre = v_nombre, padre_id = p_padre_id, activa = v_activa
     where id = p_id;
    v_id := p_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, antes, despues)
    select v_admin, 'categorias', v_id::text, 'cambio', to_jsonb(v_antes), to_jsonb(c)
      from public.categorias c where c.id = v_id;
  end if;

  return v_id;
end;
$function$;

revoke all on function public.admin_guardar_categoria(uuid, uuid, text, uuid, boolean) from public;
grant execute on function public.admin_guardar_categoria(uuid, uuid, text, uuid, boolean) to anon;

-- ---------------------------------------------------------------- modificadores
-- El grupo no cambia despues del alta: las parejas sin comision y lo ya cobrado lo suponen.
-- Un grupo con minimo >= 1 (tortilla, guiso) no puede quedarse sin opciones activas.
create or replace function public.admin_guardar_modificador(
  p_token uuid, p_id uuid, p_grupo text, p_nombre text, p_precio_delta numeric, p_activo boolean
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin   uuid := public.admin_de_sesion(p_token);
  v_nombre  text := regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
  v_activo  boolean := coalesce(p_activo, true);
  v_grupo   public.modificador_grupos;
  v_antes   public.modificadores;
  v_id      uuid;
begin
  if p_id is not null then
    select * into v_antes from public.modificadores where id = p_id for update;
    if not found then
      raise exception 'La opción ya no existe';
    end if;
    if p_grupo is distinct from v_antes.grupo then
      raise exception 'Una opción no puede cambiar de grupo';
    end if;
  end if;

  select * into v_grupo from public.modificador_grupos where clave = p_grupo;
  if not found then
    raise exception 'Grupo no válido';
  end if;

  if v_nombre = '' then
    raise exception 'Escribe el nombre';
  end if;

  if p_precio_delta is null or p_precio_delta < 0 then
    raise exception 'El precio adicional no puede estar vacío ni ser negativo';
  end if;

  if exists (select 1 from public.modificadores
              where grupo = p_grupo and lower(nombre) = lower(v_nombre)
                and id is distinct from p_id) then
    raise exception 'Ya existe "%" en %', v_nombre, lower(v_grupo.nombre);
  end if;

  if p_id is not null and v_antes.activo and not v_activo and v_grupo.minimo >= 1
     and not exists (select 1 from public.modificadores
                      where grupo = p_grupo and activo and id <> p_id) then
    raise exception 'Es la última opción activa de %: la gordita la necesita', lower(v_grupo.nombre);
  end if;

  if p_id is null then
    insert into public.modificadores (grupo, nombre, precio_delta, activo)
    values (p_grupo, v_nombre, round(p_precio_delta, 2), v_activo)
    returning id into v_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, despues)
    select v_admin, 'modificadores', v_id::text, 'alta', to_jsonb(m)
      from public.modificadores m where m.id = v_id;
  else
    update public.modificadores
       set nombre = v_nombre, precio_delta = round(p_precio_delta, 2), activo = v_activo
     where id = p_id;
    v_id := p_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, antes, despues)
    select v_admin, 'modificadores', v_id::text, 'cambio', to_jsonb(v_antes), to_jsonb(m)
      from public.modificadores m where m.id = v_id;
  end if;

  return v_id;
end;
$function$;

revoke all on function public.admin_guardar_modificador(uuid, uuid, text, text, numeric, boolean) from public;
grant execute on function public.admin_guardar_modificador(uuid, uuid, text, text, numeric, boolean) to anon;

-- ---------------------------------------------------------------- precio de la combinada
-- Solo el precio: minimo, maximo y orden de los grupos no se editan desde el POS (spec 017).
-- Solo aplica a un grupo que ya cobra combinada (hoy, guiso).
create or replace function public.admin_guardar_precio_combinada(
  p_token uuid, p_grupo text, p_precio numeric
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin uuid := public.admin_de_sesion(p_token);
  v_antes public.modificador_grupos;
begin
  select * into v_antes from public.modificador_grupos where clave = p_grupo for update;
  if not found then
    raise exception 'Grupo no válido';
  end if;

  if v_antes.precio_combinada <= 0 then
    raise exception 'Este grupo no cobra combinada';
  end if;

  if p_precio is null or p_precio <= 0 then
    raise exception 'El precio de la combinada debe ser mayor que cero';
  end if;

  update public.modificador_grupos
     set precio_combinada = round(p_precio, 2)
   where clave = p_grupo;

  insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, antes, despues)
  select v_admin, 'modificador_grupos', p_grupo, 'cambio', to_jsonb(v_antes), to_jsonb(g)
    from public.modificador_grupos g where g.clave = p_grupo;
end;
$function$;

revoke all on function public.admin_guardar_precio_combinada(uuid, text, numeric) from public;
grant execute on function public.admin_guardar_precio_combinada(uuid, text, numeric) to anon;

-- ---------------------------------------------------------------- parejas sin comision
-- El precio las busca en cualquier orden (gordita.js); aqui se evita guardar la misma dos veces.
create or replace function public.admin_agregar_pareja(
  p_token uuid, p_modificador_id uuid, p_con_modificador_id uuid, p_motivo text
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin  uuid := public.admin_de_sesion(p_token);
  v_motivo text := nullif(regexp_replace(trim(coalesce(p_motivo, '')), '\s+', ' ', 'g'), '');
begin
  if p_modificador_id is null or p_con_modificador_id is null then
    raise exception 'Elige los dos guisos';
  end if;

  if p_modificador_id = p_con_modificador_id then
    raise exception 'Elige dos guisos distintos';
  end if;

  if (select count(*) from public.modificadores
       where id in (p_modificador_id, p_con_modificador_id) and grupo = 'guiso') <> 2 then
    raise exception 'Las parejas solo son entre guisos';
  end if;

  if v_motivo is null then
    raise exception 'Escribe el motivo';
  end if;

  if exists (select 1 from public.modificador_excepciones
              where (modificador_id = p_modificador_id and con_modificador_id = p_con_modificador_id)
                 or (modificador_id = p_con_modificador_id and con_modificador_id = p_modificador_id)) then
    raise exception 'Esa pareja ya existe';
  end if;

  insert into public.modificador_excepciones (modificador_id, con_modificador_id, motivo)
  values (p_modificador_id, p_con_modificador_id, v_motivo);

  insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, despues)
  select v_admin, 'modificador_excepciones',
         p_modificador_id::text || '+' || p_con_modificador_id::text, 'alta', to_jsonb(x)
    from public.modificador_excepciones x
   where x.modificador_id = p_modificador_id and x.con_modificador_id = p_con_modificador_id;
end;
$function$;

revoke all on function public.admin_agregar_pareja(uuid, uuid, uuid, text) from public;
grant execute on function public.admin_agregar_pareja(uuid, uuid, uuid, text) to anon;

-- Quitar si se borra: una pareja no la cita ninguna orden (lo cobrado esta copiado en
-- orden_item_modificadores).
create or replace function public.admin_quitar_pareja(
  p_token uuid, p_modificador_id uuid, p_con_modificador_id uuid
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin uuid := public.admin_de_sesion(p_token);
  v_antes public.modificador_excepciones;
begin
  -- Primero se lee una y luego se borran las dos direcciones: un "returning into" con dos
  -- filas borradas seria error.
  select x.* into v_antes
    from public.modificador_excepciones x
   where (x.modificador_id = p_modificador_id and x.con_modificador_id = p_con_modificador_id)
      or (x.modificador_id = p_con_modificador_id and x.con_modificador_id = p_modificador_id)
   limit 1
   for update;

  if not found then
    raise exception 'Esa pareja ya no existe';
  end if;

  delete from public.modificador_excepciones x
   where (x.modificador_id = p_modificador_id and x.con_modificador_id = p_con_modificador_id)
      or (x.modificador_id = p_con_modificador_id and x.con_modificador_id = p_modificador_id);

  insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, antes)
  values (v_admin, 'modificador_excepciones',
          v_antes.modificador_id::text || '+' || v_antes.con_modificador_id::text,
          'quitar', to_jsonb(v_antes));
end;
$function$;

revoke all on function public.admin_quitar_pareja(uuid, uuid, uuid) from public;
grant execute on function public.admin_quitar_pareja(uuid, uuid, uuid) to anon;

-- ---------------------------------------------------------------- mesas
create or replace function public.admin_guardar_mesa(
  p_token uuid, p_id uuid, p_numero integer, p_nombre text, p_activa boolean
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin  uuid := public.admin_de_sesion(p_token);
  v_nombre text := nullif(regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g'), '');
  v_activa boolean := coalesce(p_activa, true);
  v_antes  public.mesas;
  v_id     uuid;
begin
  if p_numero is null or p_numero <= 0 then
    raise exception 'El número de mesa debe ser mayor que cero';
  end if;

  if exists (select 1 from public.mesas where numero = p_numero and id is distinct from p_id) then
    raise exception 'Ya existe la mesa %', p_numero;
  end if;

  if p_id is not null and not v_activa
     and exists (select 1 from public.ordenes where mesa_id = p_id and estado = 'abierta') then
    raise exception 'La mesa tiene una cuenta abierta: ciérrala o cámbiala de mesa primero';
  end if;

  if p_id is null then
    insert into public.mesas (numero, nombre, activa)
    values (p_numero, coalesce(v_nombre, 'Mesa ' || p_numero), v_activa)
    returning id into v_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, despues)
    select v_admin, 'mesas', v_id::text, 'alta', to_jsonb(m)
      from public.mesas m where m.id = v_id;
  else
    select * into v_antes from public.mesas where id = p_id for update;
    if not found then
      raise exception 'La mesa ya no existe';
    end if;

    update public.mesas
       set numero = p_numero, nombre = coalesce(v_nombre, 'Mesa ' || p_numero), activa = v_activa
     where id = p_id;
    v_id := p_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, antes, despues)
    select v_admin, 'mesas', v_id::text, 'cambio', to_jsonb(v_antes), to_jsonb(m)
      from public.mesas m where m.id = v_id;
  end if;

  return v_id;
end;
$function$;

revoke all on function public.admin_guardar_mesa(uuid, uuid, integer, text, boolean) from public;
grant execute on function public.admin_guardar_mesa(uuid, uuid, integer, text, boolean) to anon;

-- Verificar
select p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_ejecuta,
       p.prosecdef as security_definer
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('admin_guardar_producto', 'admin_guardar_categoria',
                     'admin_guardar_modificador', 'admin_guardar_precio_combinada',
                     'admin_agregar_pareja', 'admin_quitar_pareja', 'admin_guardar_mesa')
 order by p.proname;
