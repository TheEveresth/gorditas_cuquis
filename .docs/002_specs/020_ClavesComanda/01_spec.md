# 020 — Claves de guiso en la comanda

## Qué pide el negocio

Hoy la cocina recibe la orden escrita a mano en un papelito: **cantidad + clave** del guiso,
en letra grande, y la tortilla anotada aparte para un grupo de renglones (`T.H` harina, `T.M`
maíz). Ejemplos reales (fotos del 2026-12-12):

```
1 RQ   |  1 RQ          1 D            2 RQ
1 PR   |  1 PR  T.M     1 PR  T.H      1 B    T.H
1 HV   |  1 HV          1 PV           1 PV
1 FQ   |  1 FQ          1 FQ           Lety · P/llevar
1 Ch   |  1 Ch          1 B
T.H       Abraham       2 DIS 3 Ch
                        2 HV  3 RQ  T.M
                        2 B   2 PV
                        Enrique · 270
```

La comanda impresa actual pone el nombre completo ("1 x GORDITA DE PICADILLO ROJO / Maíz") en
letra chica de ancho fijo. El dueño dijo que la idea es buena, pero a quien arma las gorditas
le cuesta leerla de un vistazo.

Lo que se quiere:

1. Cada guiso (y cada tortilla) tiene guardada una **clave corta** (`RQ`, `PR`, `Ch`…).
2. Al **tomar la orden** se sigue viendo el nombre completo: nada cambia para quien captura.
3. En la **comanda de cocina** las gorditas salen como `cantidad + clave`, en letra **grande**
   —del tamaño del "¡Gracias por su preferencia!" del ticket— y **sin negrita**, para que no se
   vea saturada.
4. Las gorditas se agrupan por tortilla, como en el papel: primero las de maíz, luego las de
   harina, cada grupo con su encabezado.
5. La clave se administra desde Catálogos › Gordita, junto al nombre del guiso.

## Reglas

- La clave es de 1 a 4 letras o números, se guarda en mayúsculas y no se repite dentro de su
  grupo (dos guisos no pueden tener la misma).
- Un guiso **sin clave** sale en la comanda con su nombre completo: nada se pierde si falta.
- Gordita combinada (2 o 3 guisos): las claves unidas con `+` (`R+Q`, `PR+FQ+CH`).
- El nombre del cliente sale en la misma letra grande que las gorditas.
- El ticket del cliente, el historial, Pedidos y el panel siguen con nombres completos.
- Lo que no es gordita (bebidas, postres, paquetes) sigue saliendo con su nombre, en la letra
  actual.

## Viabilidad

Viable y de bajo riesgo:

- Es **una columna nueva** (`modificadores.clave`) que acepta nulo: no cambia precios, ni el
  cobro, ni las órdenes ya guardadas. Las órdenes viejas también salen con clave al reimprimir,
  porque la clave se lee del catálogo, no de la orden.
- La comanda ya se imprime como HTML en un `iframe` (así sale el logo y el "Gracias" del ticket),
  así que se puede mezclar letra grande proporcional con el texto de ancho fijo actual sin tocar
  la impresora ni el driver.
- La administración ya existe (plan 017); solo se agrega un campo.

Riesgo a probar en papel: una letra sin negrita en térmica puede salir **tenue**. Se prueba con
peso normal (400) y, si se ve débil, se sube a 500 (medio), que sigue sin ser negrita.

## Respuestas (2026-12-12)

1. Se siembran las claves de la tabla de abajo tal como están; la que resulte distinta se
   corrige desde Catálogos › Gordita. `D` se toma como Discada (`DIS`) hasta que se diga otra cosa.
2. Combinada con `+`: `R+Q`.
3. El nombre del cliente también va en letra grande.

## Preguntas que se hicieron (para el dueño, antes del script 02)

1. **Las claves.** Propuesta tomada de las fotos (las marcadas con ? se deducen):

   | Guiso | Clave | | Guiso | Clave |
   |---|---|---|---|---|
   | Barbacoa | B | | Nopales con Huevo | NH ? |
   | Chicharrón | CH | | Nopales Rojos | NR ? |
   | Discada | DIS | | Papa con Queso | PQ ? |
   | Frijoles con Queso | FQ | | Picadillo Rojo | PR |
   | Frijoles Rojos | FR ? | | Picadillo Verde | PV |
   | Huevo Rojo | HR ? | | Queso | Q ? |
   | Huevo Verde | HV | | Rajas | R ? |
   | Requesón | REQ ? | | Surtidas | S ? |
   | Tortilla maíz | M | | Tortilla harina | H |
   | Pico de gallo (extra) | PG ? | | | |

   En el papel aparece `D` sola (foto 2): ¿es Discada (que en otra foto es `DIS`) o un guiso que
   no está en el catálogo, como deshebrada?
2. **`RQ` en el papel**: ¿es "Rajas + Queso" (una combinada) o se piensa como un guiso aparte?
   Si es combinada, la propuesta es imprimir `R+Q`; pegarlas sin signo (`RQ`) choca con
   `FQ` (¿Frijoles con Queso o Frijoles + Queso?).
3. ¿El nombre del cliente o mesero (Abraham, Enrique, Lety) también en grande? Hoy la comanda ya
   lo trae en letra chica.

## No entra

Pantalla de cocina (KDS), claves para productos que no son gordita, cambiar el ticket del cliente
y guardar la clave en la orden (se lee del catálogo vigente).
