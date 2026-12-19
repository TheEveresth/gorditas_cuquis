# Decisiones

Registro de decisiones del proyecto, la más nueva primero. Cada una dice qué se decidió y por
qué. No tiene límite de largo: a diferencia de `MEMORY.md`, una decisión no caduca hasta que otra
la reemplaza.

**Cuándo leerlo:** antes de proponer algo que pueda contradecir una decisión (cambiar de
framework, tocar el cobro, mover datos de conexión, cambiar cómo se guardan los pagos).

**Cómo se mantiene:** una decisión nueva la **propone** el agente y la aprueba el usuario. Una
decisión que cambia no se borra: se marca **reemplazada** con la fecha y se agrega la nueva.
El detalle de un cambio vive en su plan (`.docs/002_specs/`); aquí solo la decisión y el porqué.

---

## 2026-12-18 — La base decide permisos, autor, precio y totales; `anon` solo lee
Todo lo que escribe va por una RPC con el token de la sesión: la base revisa el permiso, toma el
empleado de la sesión y calcula el precio de cada renglón y los totales de la orden. `anon` no
escribe directo en ninguna tabla. La regla de precio de la gordita vive en dos lugares:
`gordita.js` la muestra al capturar y `precio_renglon` la cobra; un cambio toca los dos (igual la
secuencia de estados de Pedidos). **Por qué:** la llave `publishable` está en el navegador, y con
ella cualquiera podía escribir en las tablas de órdenes, ponerse como autor de otro o cambiar un
precio. Plan 021.

## 2026-12-18 — Tabla con RLS, sin política y sin GRANT = cerrada a propósito
Las tablas sin pantalla (nómina, inventario, gastos…) y las sensibles (sesiones, usuarios, roles,
bitácora) se quedan así, y el aviso INFO del linter de Supabase ("RLS sin políticas") se acepta.
**Por qué:** sin política ni `GRANT` nadie desde el navegador las lee ni las escribe, que es lo
que se quiere; abrirlas solo para callar el aviso sería peor. Al darles pantalla: política y
`GRANT` de lectura, o RPC si es sensible. Plan 021 (deuda 004).

## 2026-12-13 — Comanda en dos columnas y bebidas aparte
Con dos o más paquetes con gorditas, la comanda va en dos columnas (el 3 debajo del 1) y la letra
grande baja a 3.8 mm. Lo que no es gordita sale al final, en "BEBIDAS Y OTROS", con su paquete
(`P1`, `P2`), en lugar de que el sistema avise al servir. **Por qué:** con varios paquetes la
comanda crecía y gastaba papel; así la anota la cocina a mano, y la cocina solo prepara gorditas.
Avisar al servir dependería de que alguien mire la pantalla. Probada en la térmica.

## 2026-12-12 — La comanda de cocina usa claves de guiso en letra grande
Cada guiso, tortilla y extra tiene una clave corta (`modificadores.clave`, 1 a 4 letras o
números, editable en Catálogos › Gordita). La comanda saca las gorditas como `cantidad + clave`
en letra grande sin negrita, agrupadas por tortilla; la combinada une claves con `+` (`R+Q`) y los
extras van entre paréntesis (`FQ (PG)`). La clave se lee del catálogo vigente, no se copia a la
orden. El ticket y las pantallas siguen con el nombre completo. **Por qué:** así anota la cocina
a mano y se lee de un vistazo; con el nombre completo en letra chica le costaba a quien arma las
gorditas. Plan 020.

## 2026-12-12 — Se entra como usuario, no como empleado; permisos por rol y extras
`empleados` es el personal; `usuarios` dice quién de ese personal entra al sistema. Se entra con
el número de empleado y la contraseña del usuario (bcrypt, RPC `iniciar_sesion`), que devuelve
un token y los permisos. Lo que alguien puede hacer es lo de su rol más sus permisos extra, y
solo si el usuario, su empleado y su rol están activos. Siempre debe quedar alguien activo con
Usuarios y Roles; la base no deja quitarlo. **Por qué:** no todo el personal usa el sistema, los
nombres se repiten (dos Toñitas, dos Marías) y los accesos tienen que poder ajustarse sin tocar
código. Planes 017 y 018. Límite aceptado: tomar órdenes, cobrar y la caja revisan el permiso
solo en pantalla (deuda 019). **Cerrado el 2026-12-18** con el plan 021.

## 2026-12-12 — Caja obligatoria para cobrar, corte a ciegas, cancelar solo con admin
**Reemplazada en parte el 2026-12-12:** la cancelación ya no la autoriza "un admin" sino quien
tenga el permiso "Autorizar cancelación" (RPC `cancelar_pedido`, plan 018). Lo de la caja sigue.
Sin caja abierta no se cobra; el corte se cuenta sin ver el esperado. Un pedido se cancela
solo sin pagos, con motivo de lista y la contraseña de un admin, que la base verifica con
bcrypt. **Por qué:** que todo pago caiga en un corte y el corte cuadre de verdad, y que una
cancelación no dependa del id de empleado que manda el navegador (se puede falsear con la llave
pública). Plan 016.

## 2026-12-12 — El cobro sigue pudiendo agregar productos
Además de "Editar", el cobro conserva el catálogo. **Por qué:** al pagar, el cliente puede pedir
algo rápido (un postre). Lo agregado en el cobro no sale en comanda de "agregado". Plan 015.

## 2026-12-12 — Cambiar de mesa al editar, sin aviso impreso a la cocina
Un pedido para comer aquí puede cambiar de mesa desde "Editar". No sale papel para la cocina:
la tarjeta de Pedidos ya muestra la mesa nueva. **Por qué:** el cliente a veces se cambia de
lugar o pide que lo cambien, y un papel más en la cocina es ruido. Plan 015.

## 2026-12-12 — Editar un pedido: solo agregar sobre lo cobrado o lo servido
Lo cobrado no se suma, resta ni quita; en un pedido servido o listo lo que ya estaba no se
resta. Lo agregado sale en su propia comanda y el pedido vuelve a "por preparar". **Por qué:** el
cliente agrega productos sobre la marcha, pero lo ya cobrado o servido no se puede deshacer.
Regla en `reglas-negocio.md`; plan 015.

## 2026-12-12 — Los `id` siguen siendo uuid; el número de orden es `folio`
`ordenes.folio` es un consecutivo aparte (identity). **Por qué:** cambiar la llave primaria
obligaba a reescribir las llaves foráneas de `orden_items`, `orden_paquetes` y `pagos_venta`, la
app y los registros de comandas impresas, con riesgo de romper relaciones en producción, para
ganar solo un número legible, que `folio` ya da. Plan 015.

## 2026-12-12 — Sin pagos por transferencia
El cobro solo ofrece efectivo y tarjeta. El `check` de `pagos_venta` no se tocó y el pago
histórico por transferencia se conserva. **Por qué:** el negocio dejó de aceptarlas.

## 2026-12-12 — Se quita la pantalla "Para llevar"
**Por qué:** "Nueva orden" hace lo mismo y además pide el nombre del cliente. Plan 015.

## 2026-12-12 — Los datos de prueba se quedan mientras estemos en desarrollo
Antes del despliegue se borran con un script quirúrgico (borrado físico, no lógico) que conserve
el catálogo. **Por qué:** la base es la de producción y las pruebas de cobro necesitan datos
reales.

## 2026-11-21 — No se migra a Angular ni a Next.js por ahora
Primero las deudas y el catálogo con las reglas de precio. Se reabre cuando el cuello de botella
sea la interfaz: tiempo real en cocina, estado compartido entre pantallas, o DOM repetido que ya
duela. Si se migra, un SPA estático con build (Vite) antes que Next.js —su valor es el servidor y
aquí no hay— o Angular, que es ceremonia de equipo grande.
**Por qué:** el bloqueo de hoy es modelar el precio de la gordita, que es base de datos y no
interfaz; y `datos.js` ya aísla las consultas, así que migrar después sigue siendo barato.

## 2026-11-14 — Los pagos anteriores a esa fecha quedan inflados
Los 37 pagos anteriores al 2026-11-14 tienen el monto inflado (≈$606 de más). No se corrigen:
son datos de prueba de abril-mayo. **Todo reporte de `pagos_venta` filtra por fecha.**

## 2026-11-14 — El cobro completo ocurre en la RPC `cobrar_items`
Una transacción, y el monto lo calcula la base. **Por qué:** el navegador mandaba lo recibido en
efectivo como monto cobrado.

## 2026-11-14 — Contraseñas verificadas con `bcrypt` dentro de la base
**Reemplazada el 2026-12-12** por "Se entra como usuario, no como empleado": sigue siendo bcrypt
dentro de la base, pero contra `usuarios` y por `iniciar_sesion`; `login_empleado` se borró.
RPC `login_empleado`; el navegador ya no lee la tabla `empleados`. **Por qué:** estaban en texto
plano.

## 2026-11-14 — Las pantallas no consultan la base
Toda consulta en `js/core/datos.js` y los datos de conexión en `js/core/conexion.js`. **Por
qué:** los nombres de tablas estaban repartidos en ocho archivos. No cambia la seguridad: la
llave es pública y protegen RLS, `GRANT` y RPC.

## 2026-11-14 — Skills canónicas en `.claude/skills/`
No en `.agents/` con enlaces como COMPRE. **Por qué:** una herramienta, una persona, y Windows
no hace enlaces sin permisos de administrador.

## 2026-11-14 — `efectivo_recibido` y `cambio` no se guardan
Solo se muestran (y desde el 2026-12-12 salen en el ticket del momento). **Por qué:** salieron de
`monto` al arreglar el cobro y el corte de caja todavía no existe. Deuda 008.
