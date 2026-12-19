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
- Comanda con claves de guiso en letra grande (plan 020), en dos columnas con varios paquetes
  y bebidas aparte con P1/P2 (2026-12-13); probada en la térmica. Claves: Catálogos › Gordita.
- Plan 021 cerrado (2026-12-18): todo lo que escribe va con token y permiso; precio y totales
  los calcula la base; `anon` solo lee. Sin deudas abiertas (la 006 está aceptada).
- Sin despliegue: el sistema corre solo en la computadora del usuario, abierto como `file:///`.

## Decisiones

Todas, con su porqué completo: `.docs/001_arquitectura/decisiones.md`. Las que pesan a diario:
- Los datos de prueba se quedan hasta antes del despliegue; luego se borran sin tocar el catálogo.
- Todo reporte de `pagos_venta` filtra por fecha: lo anterior al 2026-11-14 está inflado.
- El número de orden es `folio`; los `id` siguen siendo uuid.

## Pendientes

- Decidir con el dueño si se sale a producción solo para vender, antes de reportes,
  proveedores y nómina (hoy la decisión del 2026-12-12 dice esperar a los cuatro).
- Antes de ventas reales: base de desarrollo aparte, script de limpieza de datos de prueba,
  plan sin internet, revisar respaldos de Supabase y dejar listo el equipo de caja.
- Siguiente módulo: reportes, proveedores y gastos o nómina (`.docs/002_specs/README.md`).
