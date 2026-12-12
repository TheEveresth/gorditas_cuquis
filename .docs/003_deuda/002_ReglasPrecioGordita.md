# 002 — Las reglas de precio no se pueden representar

**Riesgo:** alto · **Estado:** **cerrada** 2026-12-12 · Detectada el 2026-11-14

`productos` solo tiene `precio_venta` y `precio_empleado`: dos números planos. Las reglas reales
del negocio (ver `.docs/001_arquitectura/reglas-negocio.md`) son otra cosa:

- base $14 maíz, **+$1** si es harina;
- **+$2** de comisión por guiso, y las comisiones **se acumulan**;
- hay guisos exceptuados que no cobran comisión;
- **−$2** de descuento al personal.

**Qué provoca:** no hay dónde guardar nada de eso. Mientras siga así, el precio de una gordita
con dos comisiones lo calcula el cajero de memoria.

**Cómo se cierra:** el plan [013](../002_specs/013_PrecioGordita/), escrito el 2026-11-21. El
modelo elegido es producto base + modificadores con su propio precio. Las excepciones son
**parejas** de guisos y van en su propia tabla, `modificador_excepciones` (decidido el
2026-12-11; antes se pensó resolverlas con un `0` en el guiso, y no alcanza).
Es el plan que desbloquea la deuda [001](001_CatalogoNoCargado.md).

## Cómo se cerró (2026-12-12)

Con el plan [013](../002_specs/013_PrecioGordita/): grupos de modificadores con su
`precio_combinada`, cada guiso con su `precio_delta` y las parejas sin comisión en
`modificador_excepciones`. El precio lo arma `js/core/gordita.js` en un solo lugar y se guarda
ya sumado en `orden_items.precio_unitario`; `cobrar_items` no cambió y cobró bien una cuenta con
gorditas combinadas (paso 8). La lista de arriba tenía dos errores que corrigió el dueño: las
comisiones **no** se acumulan (lo que existe es el recargo por combinada) y las excepciones son
**parejas**. Las reglas vigentes están en `.docs/001_arquitectura/reglas-negocio.md`. El
descuento al personal (−$2) sigue fuera: es el módulo `consumos_empleado`.
