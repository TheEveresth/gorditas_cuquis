// ============================================================
// TICKET DE VENTA (impresora térmica de 58 mm)
// ============================================================
// El papel que se le entrega al cliente al cerrar la cuenta: logo, datos del
// negocio, lo que consumió con su importe, el total y cómo pagó. Es distinto
// de la comanda (comanda.js), que va a la cocina sin precios.
//
// Sale de la orden ya cobrada en la base. Desde el plan 016 lo recibido y el
// cambio de cada pago en efectivo se guardan y salen también al reimprimir;
// en pagos anteriores solo aparecen si quien llama los pasa (`cobro`).
//
// Depende de `ui`, `datos`, `modeloOrden` y `comandas` (formato y envío).
// Define el global `tickets`.

const tickets = (() => {

  // Datos del negocio, dados por el dueño el 2026-12-12.
  const NEGOCIO = {
    nombre: "Gorditas Cuquis",
    direccion: ["Juárez 202, Villa Unión", "Dgo., C.P. 34800"],
    telefono: "675 867 0877",
    whatsapp: "675 129 6257"
  };

  // Copia del logo en blanco y negro puro: la térmica no imprime color.
  const LOGO = "img/logo-ticket.png";
  const GRACIAS = "¡Gracias por su preferencia!";

  const METODO = { efectivo: "Efectivo", tarjeta: "Tarjeta", transferencia: "Transferencia", otro: "Otro" };

  const f = comandas.formato;
  const dinero = n => `$${Number(n || 0).toFixed(2)}`;

  async function cargarModelo(ordenId) {
    const orden = await datos.ordenPorId(ordenId, "No se pudo leer la orden para el ticket");
    if (!orden) return null;

    const [paquetes, pagos] = await Promise.all([
      datos.paquetesDeOrden(ordenId),
      datos.pagosDeOrden(ordenId)
    ]);
    if (!paquetes || !pagos) return null;

    let mesa = null;
    if (orden.tipo === "local" && orden.mesa_id) {
      mesa = await datos.mesaPorId(orden.mesa_id, "No se pudo leer la mesa de la orden");
    }

    // Al cliente no le importan los paquetes: se juntan los renglones iguales.
    const renglones = [];
    paquetes.flatMap(p => p.orden_items || []).forEach(item => {
      const r = modeloOrden.renglon(item);
      const detalle = modeloOrden.detalle(r);
      const precio = Number(item.precio_unitario) || 0;
      const igual = renglones.find(x => x.nombre === r.nombre && x.detalle === detalle && x.precio === precio);
      if (igual) igual.cantidad += r.cantidad;
      else renglones.push({ nombre: r.nombre, detalle, precio, cantidad: r.cantidad });
    });

    return {
      numero: modeloOrden.numero(orden),
      origen: modeloOrden.origen(orden, mesa),
      cliente: modeloOrden.cliente(orden),
      cerrada: orden.closed_at,
      renglones,
      total: renglones.reduce((s, r) => s + r.cantidad * r.precio, 0),
      pagos
    };
  }

  // `cobro`: { recibido, cambio } del último pago en efectivo, si se conoce.
  function texto(modelo, { cobro = null, atendio = "" } = {}) {
    const L = [];

    NEGOCIO.direccion.forEach(l => L.push(f.centrar(l)));
    L.push(f.centrar(`Tel. ${NEGOCIO.telefono}`));
    L.push(f.centrar(`WhatsApp ${NEGOCIO.whatsapp}`));
    L.push(f.raya());
    L.push(f.centrar("TICKET DE VENTA"));
    L.push(f.dosColumnas(`ORDEN #${modelo.numero}`, modelo.origen.toUpperCase()));
    L.push(`Fecha: ${f.fecha(modelo.cerrada)}`);
    if (modelo.cliente) L.push(...f.envolver(`Cliente: ${modelo.cliente}`, 2, 0));
    if (atendio) L.push(...f.envolver(`Atendió: ${atendio}`, 2, 0));
    L.push(f.raya());

    modelo.renglones.forEach(r => {
      const importe = dinero(r.cantidad * r.precio);
      // El importe va a la derecha de la última línea del nombre.
      const lineas = f.envolver(`${r.cantidad} ${r.nombre}`, 2, 0);
      const ultima = lineas.pop();
      L.push(...lineas);
      L.push(f.dosColumnas(ultima, importe));
      if (r.detalle) L.push(...f.envolver(r.detalle, 2));
      if (r.cantidad > 1) L.push(`  ${r.cantidad} x ${dinero(r.precio)}`);
    });

    L.push(f.raya());
    L.push(f.dosColumnas("TOTAL", dinero(modelo.total)));

    // Varios pagos = cobros parciales o un pago dividido. Desde el plan 016,
    // cada pago en efectivo trae lo recibido y el cambio guardados.
    modelo.pagos.forEach(p => {
      L.push(f.dosColumnas(METODO[p.metodo_pago] || p.metodo_pago, dinero(p.monto)));
      if (p.efectivo_recibido != null) {
        L.push(f.dosColumnas("  Recibido", dinero(p.efectivo_recibido)));
        L.push(f.dosColumnas("  Cambio", dinero(p.cambio)));
      }
    });

    // Pagos anteriores al plan 016: lo recibido solo se conoce si quien
    // imprime lo acaba de cobrar.
    const guardados = modelo.pagos.some(p => p.efectivo_recibido != null);
    if (!guardados && cobro && cobro.recibido > 0) {
      L.push(f.dosColumnas("Recibido", dinero(cobro.recibido)));
      L.push(f.dosColumnas("Cambio", dinero(cobro.cambio)));
    }

    L.push(f.raya());
    L.push(f.centrar(`Impreso: ${f.fecha()}`));

    return L.join("\n");
  }

  // Vista previa del ticket y, si el operador lo pide, impresión.
  // Devuelve "impresa" | "cancelada" | "error". No se registra como la
  // comanda: un ticket repetido no hace que la cocina prepare dos veces.
  async function vistaPrevia(ordenId, { titulo = "Ticket de venta", cerrar = "Cerrar", mensaje = "", cobro = null, atendio = "" } = {}) {
    const modelo = await cargarModelo(ordenId);
    if (!modelo) return "error";

    const contenido = texto(modelo, { cobro, atendio });

    const imprimir = await ui.dialogo({
      titulo,
      mensaje,
      html: `
        <div class="ticket-vista">
          <img src="${LOGO}" alt="${ui.esc(NEGOCIO.nombre)}" class="ticket-logo">
          <pre>${ui.esc(contenido)}</pre>
          <p class="ticket-gracias">${ui.esc(GRACIAS)}</p>
        </div>`,
      tono: "exito",
      nombreIcono: "check",
      acciones: [
        { texto: cerrar, valor: false, clase: "btn-secundario" },
        { texto: "Imprimir ticket", valor: true, clase: "btn-primario", icono: "imprimir" }
      ]
    });

    if (!imprimir) return "cancelada";

    try {
      await comandas.enviar(contenido, {
        titulo: `Ticket ${modelo.numero}`,
        cabecera: `<img src="${new URL(LOGO, document.baseURI).href}" alt="">`,
        pie: ui.esc(GRACIAS)
      });
      return "impresa";
    } catch (error) {
      console.error("Error al imprimir el ticket", error);
      await ui.alerta("No se pudo abrir la impresión del ticket. El cobro sí quedó registrado.", {
        titulo: "Error de impresión", tono: "peligro"
      });
      return "error";
    }
  }

  return { vistaPrevia, texto, NEGOCIO };

})();
