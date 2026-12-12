# MEMORY.md — Gorditas Cuquis

Memoria curada entre sesiones. **Máximo 50 líneas.** Solo estado que caduca, decisiones sin
otro hogar y pendientes. No va aquí lo que ya está en `AGENTS.md`, en `.docs/001_arquitectura/`
ni en las skills. Los agentes **proponen** entradas; el usuario las aprueba. Sin secretos.

## Estado actual

- Supabase `fkzargiqommrbagqnemm`: una sola base para desarrollo y producción. Pagos de prueba:
  5 del 2026-11-21 ($343) y PRUEBA 013 ($93); abierta la cuenta "Elias" ($53). Reales: 0.
- Catálogo real cargado el 2026-12-11 (plan 013): 42 productos activos, 16 guisos, 6 parejas
  sin comisión; 1 empleado, 4 mesas. Conteos de filas: `count(*)`.
- `supabase-js` fijado en **2.119.2** en las ocho pantallas. Ya existe una línea `3.0.0-next`:
  no se sube de major sin probar las ocho.
- Pantallas vivas: login, dashboard, mesas, cuentas, tomar-orden, para-llevar, pedidos, pos.
  Falta: corte de caja, gastos, nómina, inventario, administración de catálogos.
- Rama de trabajo: `esantillan`. El remoto `origin` existe pero los agentes no lo tocan.
- El cobro quedó probado de punta a punta el 2026-11-21: parcial y total, con los tres métodos
  de pago. La base guarda el monto de los renglones, no lo recibido en efectivo.

## Decisiones (y por qué)

- 2026-12-12 — **Los datos de prueba se quedan mientras estemos en desarrollo.** Antes del
  despliegue se borran con un script quirúrgico (borrado físico, no lógico) que conserve el
  catálogo. Por qué: la base es la de producción y las pruebas de cobro necesitan datos reales.
- 2026-11-21 — **No se migra a Angular ni a Next.js por ahora.** Primero las deudas y el
  catálogo con las reglas de precio. Se reabre cuando el cuello de botella sea la interfaz:
  tiempo real en cocina, estado compartido entre pantallas, o DOM repetido que ya duela. Si se
  migra, un SPA estático con build (Vite) antes que Next.js —su valor es el servidor y aquí no
  hay— o Angular, que es ceremonia de equipo grande.
  Por qué: el bloqueo de hoy es modelar el precio de la gordita, que es base de datos y no
  interfaz; y `datos.js` ya aísla las consultas, así que migrar después sigue siendo barato.
- 2026-11-14 — Los 37 pagos anteriores a esa fecha quedan con el monto inflado (≈$606 de más).
  No se corrigen: son datos de prueba de abril-mayo. Todo reporte de `pagos_venta` filtra fecha.
- 2026-11-14 — El cobro completo ocurre en la RPC `cobrar_items` (una transacción) y el monto lo
  calcula la base. Por qué: el navegador mandaba lo recibido en efectivo como monto cobrado.
- 2026-11-14 — Las contraseñas se verifican con `bcrypt` dentro de la base (`login_empleado`) y
  el navegador ya no lee la tabla `empleados`. Por qué: estaban en texto plano.
- 2026-11-14 — Las pantallas no consultan la base: toda consulta en `js/core/datos.js` y los
  datos de conexión en `js/core/conexion.js`. Por qué: los nombres de tablas estaban repartidos
  en ocho archivos. No cambia la seguridad: la llave es pública y protegen RLS, `GRANT` y RPC.
- 2026-11-14 — Skills canónicas en `.claude/skills/`, no en `.agents/` con enlaces como COMPRE.
  Por qué: una herramienta, una persona, y Windows no hace enlaces sin permisos de admin.
- 2026-11-14 — `efectivo_recibido` y `cambio` no se guardan; solo se muestran. Por qué: salieron
  de `monto` al arreglar el cobro y el corte de caja todavía no existe.

## Pendientes

- Confirmar con el dueño: pareja sin comisión + un tercer guiso = combinada ($16), supuesto.
- `.docs/002_specs/009_DeudasBd/sql/01_rls_revoke_rls_auto_enable.sql`: escrito, sin ejecutar.
