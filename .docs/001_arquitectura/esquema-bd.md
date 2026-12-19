# Esquema de la base

Proyecto de Supabase **`fkzargiqommrbagqnemm`**, Postgres 17, esquema `public`. Todas las tablas
tienen RLS prendido. `NN` = no acepta nulos. Tomado de `information_schema` el **2026-11-14**;
las tablas de modificadores y `productos.grupos_modificadores`, el **2026-12-11** (plan 013);
`ordenes.folio`, `categorias.padre_id` y el estado `servido`, el **2026-12-12** (plan 015); caja,
cancelación, sesiones, bitácora, usuarios, roles y permisos, el **2026-12-12** (planes 016, 017 y
018, con el script 018/08 ya corrido); las funciones y los permisos de `anon` sobre órdenes, caja y
cobro, el **2026-12-18** (plan 021).

Este archivo es la referencia: **no se consulta la base para saber qué columnas hay.** Si al
trabajar se descubre que cambió, se actualiza aquí y se avisa.

## En uso por el POS

### `ordenes` — una cuenta
```
id uuid NN, folio bigint NN identity unique, mesa_id uuid, cliente_id uuid, empleado_id uuid,
tipo text NN, estado text NN, estado_preparacion text,
fecha_programada timestamptz, subtotal numeric, descuento numeric, total numeric,
created_at timestamptz, closed_at timestamptz,
referencia text, nombre_cliente text, telefono_cliente text, excepciones text, notas text,
folio bigint NN, cancelada_at timestamptz, cancelada_por uuid, cancelacion_autorizo uuid,
motivo_cancelacion text, detalle_cancelacion text
```
- Las tres columnas son `text` con un `check`, no enums. Lo que el `check` permite y lo que el
  POS usa de verdad no es lo mismo; comprobado el 2026-11-21 con `pg_get_constraintdef`:
- `tipo`: el `check` permite `local` | `para_llevar` | `domicilio` | `programado`. El POS solo
  escribe los dos primeros; los otros dos quedaron del diseño del Excel y no tienen pantalla.
- `estado`: el `check` permite `abierta` | `cerrada` | `cancelada`. `cobrar_items` la cierra
  cuando no queda nada pendiente. La cancela la RPC `cancelar_pedido` (plan 018), que llena
  `cancelada_at`, `cancelada_por`, `cancelacion_autorizo` (los dos -> `empleados.id`),
  `motivo_cancelacion` (`cliente_se_fue` | `error_captura` | `duplicado` | `otro`) y
  `detalle_cancelacion` (obligatorio con `otro`). Solo sin nada cobrado.
- `estado_preparacion`: el `check` permite `pendiente` | `en_produccion` | `servido` | `listo` |
  `entregado`, y el default es `pendiente`. Una orden de mesa nace `pendiente` y va a `servido`
  ("Comiendo", botón "Marcar servida") y a `listo` ("Listo para cobrar", botón "Pidió la
  cuenta"). Una para llevar nace `en_produccion` y va a `listo` ("Marcar lista").
  `pedidos.html` tiene una columna por etapa. **`entregado` lo pone el cobro (`cobrar_items_pagos`) o `cerrar_orden_pagada`** al
  cerrar la cuenta (comprobado el 2026-11-21); nadie lo escribe desde el navegador.
- `folio`: número de orden consecutivo que ve la gente (comanda, ticket, listas, historial). Las
  49 órdenes anteriores se numeraron por `created_at` el 2026-12-12; las nuevas lo toman de la
  secuencia `ordenes_folio_seq`. La llave sigue siendo `id` (uuid).
- `mesa_id` es nulo en los pedidos para llevar.
- **Escritura (plan 021):** `anon` solo lee `ordenes`, `orden_paquetes`, `orden_items` y
  `orden_item_modificadores`. Se crea con `crear_orden_sesion`, se edita con
  `editar_orden_sesion`, avanza con `cambiar_estado_preparacion_sesion` y se cobra, cierra o
  cancela por sus RPC. `empleado_id` es el de la sesión; `subtotal` y `total` los recalcula la
  base en cada cambio (`recalcular_totales_orden`).

### `orden_paquetes` — agrupación de renglones dentro de una cuenta
```
id uuid NN, orden_id uuid NN, nombre text NN, created_at timestamptz
```

### `orden_items` — un renglón cobrable
```
id uuid NN, orden_id uuid NN, paquete_id uuid, producto_id uuid,
cantidad numeric NN, precio_unitario numeric NN, total numeric,
nombre_personalizado text, notas text, pagado boolean
```
- `producto_id` es nulo en un "producto rápido": ahí el nombre va en `nombre_personalizado`.
- `pagado` es lo que permite el **cobro parcial**: se cobran renglones, no cuentas.
- `precio_unitario` lo pone la base (`precio_renglon`, plan 021) para todo lo del catálogo; solo
  el producto rápido lleva el precio que escribe el cajero.
- `total` lo trae la tabla, pero nadie lo llena: el monto que se cobra lo recalcula
  `cobrar_items_pagos` con `cantidad * precio_unitario`.

### `pagos_venta` — un cobro
```
id uuid NN, orden_id uuid NN, metodo_pago text NN, monto numeric NN,
cobrado_por uuid, fecha timestamptz, corte_id uuid, efectivo_recibido numeric, cambio numeric
```
- `metodo_pago`: `efectivo` | `tarjeta` | `transferencia`.
- `cobrado_por` → `empleados.id` (llave foránea: un id inventado revienta el insert).
- `corte_id` -> `cortes_caja.id`: el corte en el que entró el pago (plan 016). Un pago de
  una cuenta dividida es una fila por método (`cobrar_items_pagos`).
- `efectivo_recibido` y `cambio` solo en efectivo, para el ticket (plan 016).
- Los pagos **anteriores al 2026-11-14** traen el monto inflado (se guardaba lo recibido en
  efectivo). Cualquier reporte filtra por fecha. Ver `MEMORY.md`.

### `productos`, `categorias`, `mesas`
```
productos:  id uuid NN, categoria_id uuid, nombre text NN,
            precio_venta numeric NN, precio_empleado numeric NN, activo boolean, created_at,
            grupos_modificadores text[]
categorias: id uuid NN, nombre text NN, activa boolean, padre_id uuid -> categorias
mesas:      id uuid NN, numero integer NN, nombre text, activa boolean
```
`productos` no tiene política de `insert`: no hay pantalla de administración. `nombre` **no** es
único (el seed lo cuida con `where not exists`); `categorias.nombre` sí.
`categorias.padre_id` nulo = categoría principal; con valor, subcategoría (Jugos, Aguas,
Refrescos y Especiales cuelgan de Bebidas; las bebidas apuntan a la subcategoría).
`grupos_modificadores` dice qué grupos acepta el producto: `{tortilla,guiso,extra}` en la
`Gordita` y nulo en todo lo demás.

### Modificadores de la gordita (plan 013)
```
modificador_grupos:       clave text NN (pk), nombre text NN, minimo integer NN,
                          maximo integer, precio_combinada numeric NN, orden integer NN
modificadores:            id uuid NN, grupo text NN -> modificador_grupos.clave, nombre text NN,
                          precio_delta numeric NN, activo boolean NN, created_at,
                          clave text (1-4 [A-Z0-9], plan 020)
                          unique (grupo, nombre); unique (grupo, clave) where clave is not null
modificador_excepciones:  modificador_id uuid NN, con_modificador_id uuid NN, motivo text
                          pk (los dos), check (distintos); los dos -> modificadores.id
orden_item_modificadores: id uuid NN, orden_item_id uuid NN -> orden_items (on delete cascade),
                          modificador_id uuid -> modificadores, nombre text NN,
                          precio_delta numeric NN, created_at
```
- Grupos: `tortilla` 1-1, `guiso` 1-3 con `precio_combinada` 2, `extra` 0-sin tope.
  `maximo` nulo = sin tope.
- `precio_combinada > 0`: con dos o más del grupo se cobra eso **una vez, en lugar** de los
  `precio_delta`; salvo que sean exactamente dos y formen una fila de `modificador_excepciones`
  (en cualquier orden), que no cobran nada.
- `orden_item_modificadores` **copia** `nombre` y `precio_delta`, y lo copiado es **lo que se
  cobró** por ese modificador (en una combinada el queso va en 0). El recargo va como una fila
  más, `Combinada`, con `modificador_id` nulo. Invariante:
  `orden_items.precio_unitario = productos.precio_venta + suma de los precio_delta del renglón`.
- Permisos de `anon`: `select` en las cuatro. Desde el 2026-12-18 nada más (plan 021, deudas 014
  y 019 cerradas). La base arma estas filas al guardar el renglón (`precio_renglon`).

### Caja (plan 016)
```
cortes_caja:      id uuid NN, folio bigint NN identity unique, estado text NN (abierto|cerrado),
                  abierto_por uuid NN, abierto_at timestamptz NN, fondo_inicial numeric NN,
                  cerrado_por uuid, cerrado_at timestamptz, ventas_efectivo numeric,
                  ventas_tarjeta numeric, entradas numeric, retiros numeric,
                  efectivo_esperado numeric, efectivo_contado numeric, diferencia numeric,
                  notas text
movimientos_caja: id uuid NN, corte_id uuid NN, tipo text NN (entrada|retiro), monto numeric NN,
                  motivo text NN, registrado_por uuid NN, created_at timestamptz NN
```
- Índice único parcial: solo una caja `abierto` a la vez.
- Los importes del corte los calcula y guarda `cerrar_caja`; no cambian si después se corrige
  algo. `anon` solo lee; abrir, mover y cerrar van por RPC.

### `empleados` — el personal; **no legible desde el navegador**
```
id uuid NN, numero_empleado text NN unique, nombre text NN, telefono text,
sueldo_semanal numeric NN, activo boolean NN, created_at timestamptz
```
- Desde el plan 018 es solo el personal: quien entra al sistema está en `usuarios`.
- `rol_sistema_id` y `password_hash` se borraron con el script 018/08 (2026-12-12).
- `anon` no tiene `select`: guarda el sueldo. Se lee por RPC (`admin_listar_empleados`, que
  esconde el sueldo sin `ver_sueldos`; `nombres_empleados`, que da solo id y nombre).

### Sesiones y bitácora (plan 017)
```
sesiones_empleado:  token uuid NN (pk), empleado_id uuid NN, creada_at timestamptz NN,
                    expira_at timestamptz NN, cerrada_at timestamptz
bitacora_catalogos: id bigint NN, fecha timestamptz NN, empleado_id uuid NN, tabla text NN,
                    registro text NN, accion text NN (alta|cambio), antes jsonb, despues jsonb
```
- El token lo da `iniciar_sesion` y lo revisan las RPC que escriben catálogos, usuarios, roles y
  cancelaciones. Ninguna de las dos tablas es legible por `anon`.
- Cada alta o cambio de un catálogo, empleado, usuario o rol deja una fila con el antes y el
  después (sin contraseñas).

### Usuarios, roles y permisos (plan 018)
```
permisos:         clave text NN (pk), nombre text NN, tipo text NN (pantalla|accion),
                  descripcion text, orden integer NN
roles_sistema:    id uuid NN, nombre text NN, descripcion text, created_at, activo boolean NN
rol_permisos:     rol_id uuid NN -> roles_sistema, permiso text NN -> permisos   (pk los dos)
usuarios:         id uuid NN, empleado_id uuid NN unique -> empleados, password_hash text NN,
                  rol_id uuid NN -> roles_sistema, activo boolean NN, created_at timestamptz NN
usuario_permisos: usuario_id uuid NN -> usuarios, permiso text NN -> permisos  (pk los dos)
```
- 16 permisos: 11 de pantalla (`panel`, `nueva_orden`, `mesas`, `pedidos`, `cobro`,
  `historial`, `caja`, `catalogos`, `empleados`, `usuarios`, `roles`) y 5 de acción
  (`cancelar_pedido`, `autorizar_cancelacion`, `caja_corte`, `caja_movimientos`,
  `ver_sueldos`).
- Lo que puede alguien = lo de su rol + sus extras (`usuario_permisos`), y solo si el usuario,
  su empleado y su rol están activos (`permisos_de_empleado`).
- Se entra con `empleados.numero_empleado` y `usuarios.password_hash` (bcrypt): los nombres se
  repiten.
- `anon` solo lee `permisos` (nombres del catálogo). Lo demás va por RPC con token.
- Siempre debe quedar al menos un usuario que pueda entrar con `usuarios` y `roles`
  (`revisar_quien_administra`, llamada al guardar usuario, rol o empleado).

## Funciones (RPC)

Leídas de `pg_proc` el 2026-12-18. Todas `security definer` con `search_path` fijo y
`revoke all from public`; la columna dice si `anon` la ejecuta.

| Función | anon | Qué hace |
|---|---|---|
| `iniciar_sesion(p_numero, p_password)` | sí | Revisa número y contraseña del usuario (bcrypt) y devuelve id, número, nombre, teléfono, `rol_sistema_id` (el `rol_id` del usuario), rol, token, `expira_at` y `permisos text[]`. |
| `cerrar_sesion(p_token)` | sí | Cierra la sesión del token. |
| `nombres_empleados()` | sí | id y nombre de todo el personal, para mostrar quién hizo qué. |
| `crear_orden_sesion(p_token, p_orden jsonb, p_paquetes jsonb)` | sí | Nueva orden (plan 021), permiso `nueva_orden`. Una transacción: orden, paquetes, renglones y lo que lleva cada gordita. Pone empleado, estado de preparación inicial, precios y totales. |
| `editar_orden_sesion(p_token, p_orden_id, p_cambios jsonb)` | sí | Editar una orden abierta y cada cambio del cobro, permiso `nueva_orden` o `cobro`. `p_cambios`: `datos`, `eliminar`, `cantidades`, `descartar_paquetes`, `nuevos`, `volver_a_preparar`. No toca lo cobrado; en una orden servida solo agrega o suma. |
| `cambiar_estado_preparacion_sesion(p_token, p_orden_id, p_estado)` | sí | Pedidos, permiso `pedidos`: solo el estado que sigue (la regla de `modeloOrden.siguienteEstado`). |
| `cobrar_items_pagos_sesion(p_token, p_orden_id, p_item_ids, p_pagos jsonb)` | sí | El cobro, permiso `cobro`; el cajero es el de la sesión. Llama a `cobrar_items_pagos`. |
| `cerrar_orden_pagada_sesion(p_token, p_orden_id)` | sí | Cierra una cuenta sin renglones pendientes, permiso `cobro` o `nueva_orden`. |
| `abrir_caja_sesion(p_token, p_fondo)` · `registrar_movimiento_caja_sesion(p_token, p_tipo, p_monto, p_motivo)` · `cerrar_caja_sesion(p_token, p_efectivo_contado, p_notas)` | sí | La caja: `caja_corte` para abrir y cerrar, `caja_movimientos` para entradas y retiros. Llaman a las de abajo. |
| `cobrar_items_pagos(p_orden_id, p_item_ids, p_pagos jsonb, p_empleado_id)` | **no** | El cobro (plan 016): suma en la base lo no pagado de los renglones elegidos, acepta uno o varios métodos que deben sumar eso, los asigna a la caja abierta, marca `pagado` y cierra la orden si no queda nada. Falla sin caja abierta. Desde el plan 021 solo por dentro. |
| `cerrar_orden_pagada(p_orden_id)` · `abrir_caja(p_empleado_id, p_fondo)` · `registrar_movimiento_caja(…)` · `cerrar_caja(…)` | **no** | Las versiones sin token; solo por dentro desde el plan 021 (script 06). |
| `cobrar_items(…)` | **no** | El cobro anterior, de un solo método. Ya no se usa; se le quitó a `anon` (016/06). |
| `cancelar_pedido(p_token, p_orden_id, p_motivo, p_detalle, p_autoriza_numero, p_autoriza_password)` | sí | Cancela una orden abierta sin pagos. Pide `cancelar_pedido`; con `autorizar_cancelacion` se autoriza solo, sin él valida número y contraseña de un usuario que lo tenga. |
| `admin_guardar_producto`, `admin_guardar_categoria`, `admin_guardar_mesa`, `admin_guardar_modificador`, `admin_guardar_precio_combinada`, `admin_agregar_pareja`, `admin_quitar_pareja` | sí | Catálogos (plan 017), con token y permiso `catalogos`; dejan bitácora. `admin_guardar_modificador` lleva `p_clave` desde el plan 020 (nula conserva la que había, `''` la quita). |
| `admin_listar_empleados(p_token)` · `admin_guardar_empleado(p_token, p_id, p_numero, p_nombre, p_telefono, p_sueldo_semanal, p_activo)` | sí | El personal, permiso `empleados`; el sueldo solo con `ver_sueldos`. |
| `admin_listar_usuarios` · `admin_empleados_sin_usuario` · `admin_guardar_usuario(p_token, p_id, p_empleado_id, p_rol_id, p_activo, p_password, p_permisos_extra)` | sí | Usuarios, permiso `usuarios`. Contraseña y extras nulos = no cambian. |
| `admin_listar_roles` · `admin_guardar_rol(p_token, p_id, p_nombre, p_descripcion, p_activo, p_permisos)` | sí | Roles: listar con `roles` o `usuarios`; guardar con `roles`. |
| `sesion_con_permiso(p_token, p_permiso)` · `sesion_con_alguno(p_token, p_permisos text[])` · `permisos_de_empleado(p_empleado_id)` · `revisar_quien_administra()` · `admin_de_sesion(p_token)` | no | Internas: las llaman las de arriba. |
| `precio_renglon(p_producto_id, p_seleccion jsonb)` · `insertar_renglon` · `agregar_paquetes` · `recalcular_totales_orden` | no | Internas de la captura (plan 021). `precio_renglon` es la misma regla de `gorditas.armarPrecio`: si cambia una, cambia la otra. |
| `rls_auto_enable()` | no | De Supabase, del disparador `ensure_rls`; solo `postgres` y `service_role` (plan 009). |

## Tablas que existen y nadie usa

RLS prendido, **cero políticas**, ningún privilegio para `anon` (plan 021), cero filas, sin
pantalla. No están rotas: son módulos sin estrenar. Al darles pantalla hacen falta política
**y** `GRANT`.

| Módulo | Tablas |
|---|---|
| Nómina | `periodos_nomina`, `nomina_empleado`, `empleado_puestos`, `puestos`, `incentivos_empleado`, `multas_empleado`, `prestamos_empleado` |
| Inventario | `insumos`, `recetas`, `movimientos_inventario`, `proveedores` |
| Gastos | `gastos`, `pagos_gasto` |
| Otros | `clientes`, `consumos_empleado` |

## Permisos: cómo se revisan

```sql
select tablename, policyname, cmd, roles from pg_policies
 where schemaname='public' and tablename='<tabla>';
select grantee, privilege_type from information_schema.role_table_grants
 where table_schema='public' and table_name='<tabla>' and grantee='anon';
```

Hacen falta **los dos**. Una política sin `GRANT` da
`42501 permission denied for table <tabla>`. Detalle: skill `supabase-cuquis`.
