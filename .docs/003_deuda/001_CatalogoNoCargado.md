# 001 — El catálogo real no está cargado

**Riesgo:** alto · **Estado:** **cerrada** 2026-12-12 · Detectada el 2026-11-14

En la base hay **3 productos y 4 categorías**. El catálogo real son ≈45 productos y 16 guisos, y
sigue en las hojas `CATALOGO` y `GUISOS` de `SistemaCuquis_Fase1.xlsm`.

**Qué provoca:** el POS no se puede usar como único sistema. Todo lo que no está en el catálogo
se cobra como "producto rápido" con precio escrito a mano, así que los reportes por producto no
sirven y el precio depende de quién cobre.

**Por qué no está hecho:** cargar el catálogo sin resolver antes la deuda
[002](002_ReglasPrecioGordita.md) obliga a dar de alta una fila por combinación de tortilla y
guiso, que es el camino que no se quiere.

**Cómo se cierra:** el plan [013](../002_specs/013_PrecioGordita/), escrito el 2026-11-21, que
primero modela el precio y luego carga el catálogo con un script `seed` que ejecuta el usuario.
Su paso 4 está bloqueado hasta que llegue el export del Excel.

## Avance (2026-12-11)

El catálogo **ya está en la base**: 41 productos de precio plano, la `Gordita`, 16 guisos y 6
parejas sin comisión (plan 013, paso 4). Los 3 productos de prueba quedaron inactivos. La deuda
no se cierra todavía: hasta el paso 5 la gordita se captura sin guisos, así que la gordita sigue
dependiendo del cajero. Se cierra en el paso 9 del plan, junto con la 002.

## Cómo se cerró (2026-12-12)

Con el plan [013](../002_specs/013_PrecioGordita/). El catálogo del Excel se cargó por script el
2026-12-11 (41 productos de precio plano, la `Gordita`, 16 guisos, 6 parejas sin comisión) y la
gordita se captura con sus guisos en `tomar-orden` y en `pos` desde el 2026-12-12. Ya nada del
catálogo depende del "producto rápido". Cambiar un precio todavía necesita un script: eso es el
candidato "pantalla de administración de catálogos".
