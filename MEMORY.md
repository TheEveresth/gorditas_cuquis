# MEMORY.md — Gorditas Cuquis

Memoria curada entre sesiones. **Máximo 50 líneas.** Solo estado que caduca y pendientes; es
un índice. Las decisiones viven en `.docs/001_arquitectura/decisiones.md`, sin límite. No va
aquí lo que ya está en `AGENTS.md`, en `.docs/` ni en las skills. Los agentes **proponen**
entradas; el usuario las aprueba. Sin secretos.

## Estado actual

- Supabase `fkzargiqommrbagqnemm`: una sola base para desarrollo y producción. Todo lo que hay
  de órdenes, pagos, cortes (#1) y cancelaciones (#53) es de prueba. Reales: 0.
- Catálogo real cargado el 2026-12-11 (plan 013): 42 productos activos, 16 guisos, 6 parejas
  sin comisión. El personal y las mesas se administran desde el POS. Conteos: `count(*)`.
- `supabase-js` fijado en **2.119.2**; no se sube a `3.x` sin probar todas las pantallas.
- Pantallas: login, dashboard, mesas, cuentas, tomar-orden (alta y edición), pedidos, pos,
  historial, caja, catálogos, empleados, usuarios y roles. Falta: reportes, proveedores y
  gastos, nómina, inventario.
- No se sube a producción hasta tener catálogos, reportes, proveedores y nómina (2026-12-12).
- Rama de trabajo: `esantillan`. El remoto `origin` existe pero los agentes no lo tocan.
- Cobro: solo con caja abierta, efectivo, tarjeta o dividido (plan 016, cerrado 2026-12-12).
  Probado con datos reales: cobro dividido, corte impreso en la térmica y cancelación.
- Comanda con claves de guiso en letra grande (plan 020, cerrado 2026-12-12), probada en la
  térmica. Las claves sembradas se corrigen en Catálogos › Gordita si la cocina usa otras.

## Decisiones

Todas, con su porqué completo: `.docs/001_arquitectura/decisiones.md`. Las que pesan a diario:
- Los datos de prueba se quedan hasta antes del despliegue; luego se borran sin tocar el catálogo.
- Todo reporte de `pagos_venta` filtra por fecha: lo anterior al 2026-11-14 está inflado.
- El número de orden es `folio`; los `id` siguen siendo uuid.

## Pendientes

- Confirmar con el dueño: pareja sin comisión + un tercer guiso = combinada ($16), supuesto.
- Probar guardar una clave desde Catálogos › Gordita (plan 020, paso 4); confirmar con la
  cocina las claves deducidas (FR, HR, NH, NR, PQ, Q, R, REQ, S, PG).
- Planes 017, 018 y 020 cerrados el 2026-12-12. Siguiente: reportes,
  proveedores y gastos o nómina (ver candidatos en `.docs/002_specs/README.md`).
- Deuda 019: tomar órdenes, cobrar y la caja revisan permisos solo en pantalla; cerrarla junto
  con la 014.
- `.docs/002_specs/009_DeudasBd/sql/01_rls_revoke_rls_auto_enable.sql`: escrito, sin ejecutar.
