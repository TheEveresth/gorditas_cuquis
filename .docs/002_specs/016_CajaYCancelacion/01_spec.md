# 016 — Caja, pago dividido y cancelación de pedidos

Pedido del usuario el 2026-12-12, después del plan 015. Es lo que falta para operar un día
completo solo con el sistema. Las decisiones de esta página las tomó el usuario ese día.

## 1. Abrir la caja al empezar el día

- Antes de cobrar, alguien **abre la caja** y anota con cuánto dinero empieza (fondo inicial).
- Mientras la caja no esté abierta **no se puede cobrar**. Tomar órdenes sí se puede.
- Solo hay una caja abierta a la vez.
- La abre un cajero o un administrador.

## 2. Entradas y retiros de efectivo

Durante el día puede entrar efectivo que no es venta (cambio que se trae, por ejemplo) o salir
(pagarle algo a un proveedor). Cada uno se anota con su monto, su motivo y quién lo hizo.

## 3. Corte de caja

- Al cerrar, el cajero **cuenta el efectivo** y lo anota. El sistema calcula cuánto debería haber:

  fondo inicial + ventas en efectivo + entradas − retiros

  Luego muestra la diferencia (sobrante o faltante).
- El corte también muestra lo cobrado con tarjeta, que no está en la caja.
- El corte se puede imprimir en la térmica y queda guardado con su número, quién abrió, quién
  cerró y a qué hora.
- Lo hace un cajero o un administrador.
- Si quedan cuentas abiertas al cerrar, se avisa. Lo que se cobre después cae en la caja
  siguiente.

## 4. Guardar lo recibido y el cambio

En cada pago en efectivo se guarda cuánto dio el cliente y cuánto cambio se le dio. Hoy solo se
muestra en pantalla (deuda 008).

## 5. Pago dividido

Una cuenta o un paquete se puede pagar una parte en efectivo y otra con tarjeta, si el cliente
lo pide. El cajero anota cuánto va en efectivo; el resto va a tarjeta. El total lo sigue
calculando la base, y los pagos deben sumar exactamente eso.

## 6. Cancelar un pedido

- Un pedido se cancela solo si **no tiene nada cobrado**. Si ya tiene pagos, se quita lo
  pendiente y la cuenta se cierra sola (plan 015). No hay devoluciones en el sistema.
- Siempre pide confirmación y un **motivo**: "El cliente se fue", "Error de captura",
  "Pedido duplicado" u "Otro". Con "Otro", el texto es obligatorio.
- **Solo un administrador** puede cancelar. Si quien está en caja es cajero, un administrador
  autoriza ahí mismo con su número y su contraseña.
- El pedido cancelado sale de Pedidos y de la mesa. Se sigue viendo en el Historial con su
  motivo, quién lo pidió y quién lo autorizó. No se imprime nada para la cocina.

## Roles

En la base hay dos roles de sistema: `admin` (dueño o administrador) y `cajero`. Los `puestos`
(cocina, cajero, ayudante) son para la nómina, no dan permisos. Por ahora el único permiso
distinto es cancelar. Lo demás lo puede hacer cualquiera, y queda registrado quién lo hizo.

## Lo que no entra

Devoluciones, varias cajas a la vez, reportes de cortes por periodo (van con los reporteadores),
administración de empleados y roles (va con los catálogos).
