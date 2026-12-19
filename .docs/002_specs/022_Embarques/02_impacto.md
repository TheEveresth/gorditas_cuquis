# 022 — Impacto

Propuesta técnica del 2026-12-19, **antes** de las respuestas del dueño. Las preguntas 1, 2, 4 y
7 de la spec pueden cambiarla; lo que dependa de una respuesta está marcado (P1, P2…).

## Lo que ya existe en la base

Consultado el 2026-12-19, solo lectura. Las tablas están vacías (0 filas), con RLS, sin políticas
y sin `GRANT` para `anon`: cerradas a propósito (decisión del 2026-12-18).

| Tabla | Columnas hoy | Qué se hace |
|---|---|---|
| `proveedores` | `id, nombre, telefono, notas` | **se amplía** (§1) |
| `insumos` | `id, nombre, unidad, stock_actual, stock_minimo, costo_unitario, activo` | **se amplía** como el artículo (§3). Se conserva el nombre porque `recetas` la referencia y la receta será un plan futuro |
| `movimientos_inventario` | `id, insumo_id, orden_item_id, tipo, cantidad, motivo, registrado_por, created_at` | **se usa** tal cual, con un `check` de `tipo` y `embarque_renglon_id` |
| `recetas` | `producto_id, insumo_id, cantidad_usada` | no se toca (fuera de alcance) |
| `gastos`, `pagos_gasto` | `gastos(proveedor_id, concepto, monto_total, fecha, estado…)` | **no se usan**: un abono no es de un gasto, se aplica a la deuda completa. Quedan para gastos sin proveedor (otro módulo) |

## 1. Proveedores

`proveedores` + `contacto`, `whatsapp boolean`, `surte text`, `activo`, `created_at`, y:

- **frecuencia**: `frecuencia text check in ('diario','semanal','cada_n_semanas','mensual','ocasional')`,
  `dias_semana smallint[]` (0 = domingo), `cada_n smallint`, `dia_mes smallint`,
  `duracion_dias smallint` (recordatorio de los ocasionales).
- **pago**: `condicion_pago text check in ('contado','siguiente_visita','credito','dia_semana','dia_mes','abonos')`,
  `dias_credito smallint`, `dia_pago smallint`, `dias_aviso smallint default 2`,
  `limite_credito numeric(12,2)`.

## 2. Embarques y la cuenta del proveedor

- **`embarques`**: `id uuid`, `folio bigint identity` (como `ordenes` y `cortes_caja`),
  `proveedor_id`, `fecha date`, `folio_nota text`, `total numeric(12,2)`,
  `condicion text check in ('contado','credito')`, `vence date`, `notas`, `registrado_por`,
  `created_at`.
- **`embarque_renglones`**: `embarque_id`, `insumo_id`, `cantidad numeric` (en unidad de compra),
  `piezas_por_unidad numeric` (copia del artículo al momento, para que el historial no cambie si
  luego se edita), `costo_unitario numeric(12,2)` nulo (P7).
- **`proveedor_movimientos`**: la libreta. Un renglón por cargo o abono:
  `proveedor_id`, `tipo text check in ('saldo_inicial','embarque','abono','cargo','ajuste')`,
  `embarque_id` nulo, `monto numeric(12,2)` (positivo = aumenta la deuda, negativo = la baja),
  `fecha date`, `vence date` (solo cargos), `origen_dinero text check in ('caja','aparte','transferencia','tarjeta')` (solo abonos, P4),
  `movimiento_caja_id` nulo, `motivo`, `registrado_por`, `created_at`.
  Un embarque de contado deja dos renglones: el cargo y su abono.

**Saldo y aplicación a lo más viejo, calculados, no guardados.** El saldo es `sum(monto)`. Lo
pendiente de cada cargo sale con una suma acumulada: los cargos ordenados por `vence` (y
`created_at`) contra el total abonado; un cargo está pendiente por
`greatest(0, least(monto, acumulado_cargos − total_abonos))`. Así un abono nunca se "asigna" a
mano y una corrección no deja aplicaciones viejas colgadas. Se arma en una función
`estado_cuenta_proveedor(p_proveedor_id)` y en otra que da el resumen de todos (saldo, último
abono, próximo pago, días de atraso, estado del aviso).

**Fecha de pago y "hoy viene"**: funciones de la base, en un solo lugar
(`fecha_pago_embarque(p_proveedor_id, p_fecha)` y `proxima_visita(p_proveedor_id, p_desde)`). La
pantalla pide la fecha propuesta a la base; no la calcula en el navegador (lección de
`precio_renglon`: dos copias de una regla se separan). Fechas en la zona horaria de México, igual
que los cortes.

## 3. Artículos y existencias

`insumos` + `proveedor_id` (habitual), `producto_id uuid unique` nulo (el producto del POS que lo
descuenta: 1 a 1, P1), `control text check in ('ninguno','pieza')`, `unidad_compra text`,
`piezas_por_unidad numeric default 1`, `pedido_habitual numeric` (en unidades de compra),
`duracion_dias smallint`. `stock_actual` queda en piezas.

- **Descuento al vender, con disparadores** sobre `orden_items` (alta, baja, cambio de cantidad)
  y sobre `ordenes` (al pasar a `cancelada`, regresa lo no cobrado). Se elige disparador y no
  tocar cada RPC porque hoy escriben renglones `crear_orden_sesion`, `editar_orden_sesion` y
  `cancelar_pedido`, y uno nuevo se olvidaría. Cada descuento deja su renglón en
  `movimientos_inventario` con `orden_item_id`. Solo afecta productos con artículo ligado y
  `control = 'pieza'`: la gordita no se toca.
- **Nunca bloquea**: el disparador no falla si la existencia queda negativa.
- **Sugerido** (regla de la spec §7), en la base:
  `ceil(greatest(0, pedido_habitual * piezas_por_unidad − greatest(stock_actual, 0)) / piezas_por_unidad)`.
- **Agotado en la captura**: una vista sin costos, `existencias_productos(producto_id, stock,
  minimo, estado)`, con `GRANT select` a `anon` (no es sensible). La lee `catalogo.js` junto con
  el catálogo.

## 4. Quién lee y escribe

- **Escritura**: todo por RPC con token y permiso (decisión del 2026-12-18):
  `admin_guardar_proveedor`, `registrar_embarque_sesion`, `registrar_abono_sesion`,
  `registrar_cargo_proveedor_sesion`, `admin_guardar_insumo`, `registrar_conteo_sesion`,
  `registrar_merma_sesion`.
- **Lectura**: proveedores, deudas y costos son sensibles: se leen por RPC con token
  (`listar_proveedores_sesion`, `estado_cuenta_sesion`, `semana_sesion`…), como `empleados`.
  Solo la vista de existencias se abre a `anon`.
- **Caja**: un pago con origen `caja` llama por dentro a `registrar_movimiento_caja` (retiro,
  motivo "Pago a <proveedor>, embarque <folio>") y guarda su id. Si no hay caja abierta, falla con
  mensaje claro.
- **Permisos nuevos** en `permisos`: pantallas `proveedores`, `embarques`, `existencias`,
  `semana`; acciones `abonar_proveedor`, `ajustar_deuda`, `ajustar_existencias`, `ver_costos`.

## Archivos

| Archivo | Cambio |
|---|---|
| `proveedores.html` + `js/pantallas/proveedores.js` | nuevo: lista por urgencia, alta y cambio, estado de cuenta, abono, cargo, saldo inicial |
| `embarques.html` + `js/pantallas/embarques.js` | nuevo: registrar embarque, historial, "Qué pedir" por proveedor |
| `existencias.html` + `js/pantallas/existencias.js` | nuevo: artículos (catálogo), existencias en pz y paquetes, conteo y merma |
| `semana.html` + `js/pantallas/semana.js` | nuevo: vendido, pagado, por pagar, lo que queda; impresión |
| `js/core/datos.js` | operaciones nuevas |
| `js/core/shell.js` | entradas del menú con su permiso |
| `js/core/catalogo.js`, `tomar-orden.js`, `pos.js` | insignia "agotado" / "por terminarse" sin bloquear |
| `js/pantallas/dashboard.js` | tarjeta de pagos y "hoy viene" |
| `css/03-pantallas.css` | estilos de las pantallas nuevas; insignias con los tokens que ya hay |
| `.docs/001_arquitectura/*` | mapa, esquema, reglas de negocio y decisiones al cerrar |
| `AGENTS.md` | estructura del repo y orden de scripts de las pantallas nuevas |

## Riesgos y deuda que roza

- **Disparadores en `orden_items`**: tocan el camino del cobro y de la captura. Se prueban con
  una orden real de prueba (skill `verificar-cambio`) antes de dar la fase 2 por buena.
- **Refrescos sin sabor (P1)**: si el dueño quiere existencias por sabor, antes hay que partir
  los productos del catálogo y eso cambia la captura. Se decide antes de la fase 2.
- **Deuda 006**: la semana lee `pagos_venta` y `cortes_caja`, todos posteriores al 2026-11-14.
- **Decisión "sin transferencias"**: es del cobro a clientes; los pagos a proveedores pueden
  tenerlas (P4) sin contradecirla. Si se usan, se anota como decisión nueva.
- **Una sola base**: los proveedores y saldos iniciales que se capturen son reales desde el
  primer día. Los embarques de prueba quedan en producción: se acuerda su limpieza.
