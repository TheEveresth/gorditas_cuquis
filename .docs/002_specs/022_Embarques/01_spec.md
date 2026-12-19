# 022 — Embarques: proveedores, cuentas por pagar y existencias

Lo pidió el usuario el 2026-12-19, después de una sesión rápida con el dueño. Esta página dice
lo que se le entendió al dueño más las sugerencias del agente, marcadas como **(sugerencia)**.
Todo lo que está en "Preguntas para el dueño" sigue abierto: hasta que se conteste, el plan no
pasa a `en curso`.

## El problema hoy

Los proveedores y sus cuentas se llevan en libretas, con las notas de remisión, los tickets y los
comprobantes metidos ahí. Para saber si se le debe a alguien, cuándo fue el último abono, cuándo
vino el proveedor o cuándo toca pagarle, hay que hojear la libreta. Además, cada proveedor surte
con su propio ritmo (diario, semanal, mensual o un par de veces al año), y los pagos de los
semanales, mensuales y anuales se preparan el fin de semana, en el corte semanal: cuánto se
vendió, cuánto se va a proveedores y cuánto le queda al dueño.

Lo que más le importa al dueño: que **las cuentas y las fechas de pago se hagan solas**. La
captura diaria tiene que ser rápida; lo automático es el cálculo.

## Palabras

| Palabra | Qué es |
|---|---|
| **Proveedor** | quien surte: Coca-Cola, el de las donas, el del maíz y frijol |
| **Embarque** | una entrega de mercancía, con su nota de remisión o ticket. Puede pagarse al momento (contado) o quedar a deber (crédito) |
| **Abono** | un pago a un proveedor. Se aplica solo a lo que se debe desde hace más tiempo |
| **Estado de cuenta** | la "hoja de la libreta" de un proveedor: embarques, abonos y saldo, renglón por renglón |
| **Artículo** | lo que se compra. Puede tener control de existencias o no |
| **Unidad de compra / de venta** | el paquete de 12 Cocas se compra; la Coca suelta se vende |
| **Pedido habitual** | lo que normalmente se le pide a un proveedor de un artículo (3 paquetes de Coca de 600 ml) |

## 1. Proveedores

Lo que se guarda de cada proveedor. Lo marcado con ★ es obligatorio; lo demás se puede dejar en
blanco y llenarse después:

- ★ **Nombre** (la empresa o como se le conoce) y, aparte, **quién viene** (el repartidor o el
  vendedor).
- **Teléfono** y si tiene **WhatsApp** (sugerencia: un botón que abre el chat para hacer el
  pedido).
- **Qué surte**, en texto libre ("maíz y frijol", "refrescos").
- ★ **Cada cuándo surte**: diario; semanal (qué días: puede ser más de uno); cada N semanas;
  mensual (qué día del mes); u ocasional (sin fecha fija). Para los ocasionales, opcional, un
  "más o menos cada cuánto" (cada 4 meses) para recordarlo (sugerencia).
- ★ **Cómo se le paga** (de esto sale la fecha de pago de cada embarque):
  - **Contado**: se paga cuando entrega.
  - **En la siguiente visita**: lo de hoy se paga cuando vuelve (lo común con los refrescos).
  - **Crédito a N días**: vence N días después de la entrega.
  - **Día fijo**: se le paga cierto día de la semana (el sábado, lo de la semana) o del mes.
  - **Abonos libres**: se le abona cuando se puede, sin fecha fija (el maíz por tonelada). Aquí
    se acuerda una fecha por embarque, si la hay.
- **Avisar con cuántos días de anticipación** que se acerca un pago (por omisión, 2).
- **Límite de crédito** (opcional): avisa si un embarque nuevo lo pasa (sugerencia).
- Notas, y activo o inactivo.

## 2. Registrar un embarque

Cuando llega el proveedor, en menos de un minuto:

1. Se elige el proveedor. El sistema propone la fecha de hoy y la forma de pago de ese proveedor.
2. Se anota el **folio** de la nota o del ticket y el **total**.
3. **Contado o crédito.** Si es contado: con qué se pagó (de la caja o con dinero aparte, ver
   §5). Si es crédito: el sistema **calcula la fecha de pago** con lo que dice el proveedor, y se
   puede cambiar en ese embarque.
4. **Opcional:** el detalle (qué artículos y cuántos). Es obligatorio solo para lo que lleva
   existencias, porque es lo que las sube. Para un proveedor con pedido habitual, el detalle
   aparece ya lleno con la cantidad sugerida (§7) y solo se corrige.
5. **Opcional (sugerencia):** una foto de la nota, para dejar de guardar el papel. Ver preguntas.

Un embarque guardado no se borra: se corrige con un ajuste que queda registrado (igual que en la
caja).

## 3. Deuda, abonos y fechas

- El **saldo** de cada proveedor lo calcula el sistema: lo que se le compró a crédito, más los
  cargos, menos los abonos.
- Un **abono** lleva fecha, monto, con qué se pagó y quién lo dio. Se aplica solo, primero a lo
  más viejo; así se sabe qué embarques siguen pendientes y desde cuándo.
- **Cargos y ajustes** (sugerencia): un aumento de la deuda que no es embarque (un cargo extra,
  un interés) o una corrección. Siempre con motivo.
- **Saldo inicial**: para pasar las libretas al sistema, a cada proveedor se le captura lo que se
  le debe hoy, con la fecha de la deuda más vieja.
- El **estado de cuenta** se ve como la libreta: fecha, concepto (embarque con su folio, abono,
  cargo), cargo, abono y saldo que va quedando. Arriba: saldo, **última visita**, **último
  abono** (fecha y monto), **próximo pago** (fecha y monto) y **días de atraso**.

### Avisos

Cada embarque pendiente está en uno de estos estados, y el proveedor toma el peor:

| Estado | Cuándo | Se ve |
|---|---|---|
| Al corriente | falta más que la anticipación | normal |
| Por vencer | faltan los días de anticipación o menos | amarillo, "vence en 2 días" |
| Vence hoy | es hoy | naranja |
| Atrasado | ya pasó | rojo, "3 días de atraso" |

Los avisos salen en el **tablero** (una tarjeta: "Pagos: 1 atrasado, 2 esta semana"; y "Hoy
viene: Coca-Cola, Donas") y en la lista de proveedores, ordenada por urgencia.

## 4. Preparar los pagos de la semana

Hoy el dueño los prepara el fin de semana. El sistema le da una pantalla "Semana" con:

- **Lo vendido** en la semana (efectivo y tarjeta, de los cortes de caja).
- **Lo pagado** a proveedores en la semana.
- **Lo que toca pagar** la semana siguiente: cada proveedor con su fecha y su monto, más lo
  atrasado. El dueño marca qué va a pagar y el sistema suma.
- **Lo que queda**: vendido − pagado − por pagar = lo que le queda al dueño (aproximado: no
  incluye gastos sin proveedor ni nómina, que son otros módulos).

Se puede imprimir en la térmica, como el corte de caja (sugerencia: una lista de "sobres" por
proveedor).

## 5. De dónde sale el dinero

Un pago a un proveedor, al momento del embarque o como abono, puede salir de:

- **La caja abierta**: entonces el sistema anota él mismo el **retiro de caja** con el motivo
  "Pago a <proveedor>", para que el corte cuadre sin capturar dos veces.
- **Dinero aparte** (el dueño, lo apartado en el corte semanal): no toca la caja.
- **Transferencia** o **tarjeta** del negocio, si se usa con proveedores (ver preguntas).

## 6. Existencias

Cada artículo dice qué control lleva:

| Control | Ejemplo | Qué hace el sistema |
|---|---|---|
| **Sin existencias** | maíz, frijol, gas | solo guarda la compra (cuánto, a cuánto, cuándo). Opcional: avisar cuando, por el tiempo que suele durar, toque volver a pedir |
| **Por pieza vendida** | donas, refrescos, jugos, dulces | sube con cada embarque y **baja sola con cada venta** del producto del POS ligado |
| Por receta (insumo que se gasta al preparar) | — | **no entra en este plan** |

- Se compra en la **unidad de compra** (paquete, caja, costal) y se cuenta en la **unidad de
  venta** (pieza). Cada artículo dice cuántas piezas trae una unidad de compra (12, 24…).
- La existencia se muestra en las dos: "18 pz (1.5 paq)".
- **Stock mínimo**: abajo de eso, "por terminarse".
- **Agotado**: con 0 o menos sale marcado como agotado en la captura y en el cobro, pero **la
  venta no se detiene**. Una existencia negativa quiere decir que falta registrar algo: se pide
  un conteo.
- **Conteo físico y merma** (sugerencia, hace falta para que los números sirvan): contar lo que
  hay de verdad y dejar la existencia en ese número, o anotar la merma (caducado, roto,
  regalado), con motivo y quién.
- Una venta cancelada regresa sus piezas.

## 7. Cantidad sugerida para el siguiente pedido

Por cada artículo con pedido habitual, el sistema sugiere cuántas unidades de compra pedir:

> **Regla:** se completa el pedido habitual hacia arriba, en unidades enteras: nunca quedarse
> corto, y nunca una unidad completa de más.
>
> faltan = pedido habitual × piezas por unidad − existencia (si la existencia es negativa,
> cuenta como 0)
>
> sugerido = faltan ÷ piezas por unidad, **redondeado hacia arriba**; si faltan ≤ 0, nada.

Ejemplo del dueño: pedido habitual 3 paquetes de 12 = 36 pz. Quedan 18 pz (1.5 paq).
Faltan 18 pz = 1.5 paq → **sugiere 2 paquetes**, y se queda con 42 pz = 3.5 paq: más que lo
habitual (3) y menos de 4. Redondear hacia arriba garantiza las dos cosas a la vez. Pedir más ya
lo decide el usuario, cambiando el número.

| Quedan | Faltan | Sugerido | Queda en |
|---|---|---|---|
| 0 pz | 36 (3 paq) | 3 | 3 paq |
| 18 pz | 18 (1.5) | 2 | 3.5 paq |
| 25 pz | 11 (0.92) | 1 | 3.08 paq |
| 36 pz | 0 | 0 | 3 paq |
| −4 pz | 36 (cuenta como 0) | 3 | 3 paq, y se pide un conteo |

La sugerencia sale en la lista "Qué pedir" de cada proveedor (para mandarla por WhatsApp o
dictarla) y llena el detalle del embarque cuando el proveedor llega.

## 8. Permisos

Pantallas y acciones nuevas, que se dan por rol como las de hoy: ver proveedores, registrar
embarques, registrar abonos, ver existencias, hacer conteos y ajustes, y ver la semana (lo que
le queda al dueño). Propuesta: el cajero registra embarques y cuenta existencias; abonos, ajustes
de deuda y la semana, solo el administrador.

## Lo que no entra

Recetas e insumos que se gastan al preparar (cuánto maíz por gordita), facturación (CFDI), gastos
sin proveedor (renta, nómina) y las métricas de ventas por día y hora: estas últimas van en el
módulo de reportes, que ya tiene los datos que necesita (`ordenes`, `orden_items`), y se
benefician de las existencias de este plan.

## Preguntas para el dueño

Las que cambian el diseño van primero.

1. **Refrescos por sabor.** En el POS hay un solo "Refresco 600ml" (y "600ml light"), sin sabor.
   ¿Las existencias y el pedido sugerido se llevan así, todo junto, o por sabor (Coca, Sprite,
   Fanta…)? Por sabor obliga a que el cajero elija el sabor al vender.
2. **¿Qué artículos llevan existencias?** Propuesta: refrescos, jugos, aguas embotelladas, Yakult,
   donas, postres y conservas. ¿Las aguas de sabor (Jamaica, Limón) se preparan ahí? Esas no.
3. **Donas y pan del día.** ¿Lo que sobra se vende al día siguiente, se regresa al proveedor o se
   tira? Cambia si hace falta un "cierre del día" de merma.
4. **¿De dónde salen los pagos a proveedores?** ¿De la caja del día, de lo apartado el fin de
   semana, o de los dos? ¿Se le paga a algún proveedor por transferencia?
5. **La semana.** ¿De qué día a qué día va (lunes a domingo)? ¿Qué día se hace el corte semanal?
6. **Foto de la nota.** ¿La quieren? Hoy el sistema solo corre en una computadora: habría que
   tomarla con el celular y pasarla, o abrir el sistema desde el celular.
7. **Precio por embarque.** ¿Las notas traen el precio de cada artículo, o solo el total? Si traen
   el precio, se puede guardar el costo y, más adelante, la ganancia por producto.
8. **Un artículo, varios proveedores.** ¿Algo se le compra a más de uno (refrescos a Coca-Cola y a
   una tienda, por ejemplo)?
9. **¿Quién registra?** ¿El cajero recibe la mercancía y la captura, o solo el dueño?
10. **Lista de proveedores real**, con su frecuencia, su forma de pago y lo que se les debe hoy
    (para el saldo inicial).
