# MEMORY.md — Gorditas Cuquis

Memoria curada entre sesiones. **Máximo 50 líneas.** Solo estado que caduca y pendientes; es
un índice. Las decisiones viven en `.docs/001_arquitectura/decisiones.md`, sin límite. No va
aquí lo que ya está en `AGENTS.md`, en `.docs/` ni en las skills. Los agentes **proponen**
entradas; el usuario las aprueba. Sin secretos.

## Estado actual

- Supabase `fkzargiqommrbagqnemm`: una sola base para desarrollo y producción. Pagos de prueba:
  5 del 2026-11-21 ($343) y PRUEBA 013 ($93); abierta la cuenta "Elias" ($53). Reales: 0.
- Catálogo real cargado el 2026-12-11 (plan 013): 42 productos activos, 16 guisos, 6 parejas
  sin comisión; 1 empleado, 4 mesas. Conteos de filas: `count(*)`.
- `supabase-js` fijado en **2.119.2**; no se sube a `3.x` sin probar todas las pantallas.
- Pantallas: login, dashboard, mesas, cuentas, tomar-orden (alta y edición), pedidos,
  pos, historial (`para-llevar` se quitó). Falta: corte, gastos, nómina, inventario, catálogos.
- Rama de trabajo: `esantillan`. El remoto `origin` existe pero los agentes no lo tocan.
- Cobro probado de punta a punta el 2026-11-21 (parcial y total). Desde el 2026-12-12 solo
  efectivo y tarjeta: la transferencia ya no se acepta (el pago histórico se conserva).

## Decisiones

Todas, con su porqué completo: `.docs/001_arquitectura/decisiones.md`. Las que pesan a diario:
- Los datos de prueba se quedan hasta antes del despliegue; luego se borran sin tocar el catálogo.
- Todo reporte de `pagos_venta` filtra por fecha: lo anterior al 2026-11-14 está inflado.
- El número de orden es `folio`; los `id` siguen siendo uuid.

## Pendientes

- Confirmar con el dueño: pareja sin comisión + un tercer guiso = combinada ($16), supuesto.
- Plan 015 (en curso): probar de verdad el descarte de un paquete en el cobro y el guardado
  de una edición; probar en la térmica márgenes e impresión sin diálogo (`--kiosk-printing`).
- `.docs/002_specs/009_DeudasBd/sql/01_rls_revoke_rls_auto_enable.sql`: escrito, sin ejecutar.
