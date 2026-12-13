// ============================================================
// COMANDA DE COCINA (impresora térmica de 58 mm)
// ============================================================
// La comanda es el papel que se le entrega a la cocina: qué preparar, por
// paquete, sin precios ni datos de pago. NO es el ticket de venta del
// cliente, que vive en ticket.js y reutiliza de aquí el formato y el envío.
//
// Tres piezas separadas:
//   1. modelo  -> modeloOrden.paraCocina (orden.js), sale de la orden YA
//                 GUARDADA en la base, nunca del carrito.
//   2. texto   -> comandas.texto(modelo): texto plano de ancho fijo.
//   3. envío   -> enviar(texto): diálogo de impresión del navegador hacia la
//                 impresora instalada en Windows (driver PV-IMP-58MM-SC).
//
// Lo que se puede saber y lo que no: el navegador no informa si el papel
// salió. Por eso, después de mandar a imprimir, se le pregunta al operador y
// solo si confirma se registra la impresión. Imprimir no cambia el estado de
// preparación ni de pago de la orden.
//
// El registro de impresiones vive en localStorage ("comandasImpresas") y es
// de ESTE equipo: sirve para marcar las copias como REIMPRESIÓN. Guardarlo en
// la base (historial e idempotencia entre equipos) es una propuesta aparte
// que requiere cambio de esquema: .docs/REFACTOR_PROGRESS.md.
//
// Depende de `ui`, `datos` y `modeloOrden`. Define el global `comandas`.

const comandas = (() => {

  // Papel de 58 mm con 48 mm imprimibles y 32 columnas (fuente A).
  // El contenido va pegado al borde izquierdo de la hoja (`margenMm`), no
  // centrado: la térmica imprime sus 48 mm desde la izquierda, y centrar en
  // 58 mm dejaba 5 mm vacíos a la izquierda y cortaba el logo a la derecha
  // (visto en papel el 2026-12-12). Si el papel saliera corrido, se ajusta
  // `margenMm`; si se corta a la derecha, `areaMm`.
  const PAPEL = { anchoMm: 58, areaMm: 48, columnas: 32, margenMm: 0 };
  const LLAVE = "comandasImpresas";
  const DIAS_REGISTRO = 3;

  let enCurso = false;

  // ----------------------------------------------------------
  // REGISTRO LOCAL DE IMPRESIONES
  // ----------------------------------------------------------

  function leerRegistro() {
    try {
      return JSON.parse(localStorage.getItem(LLAVE) || "{}");
    } catch {
      return {};
    }
  }

  function guardarRegistro(registro) {
    const limite = Date.now() - DIAS_REGISTRO * 86400000;
    Object.keys(registro).forEach(id => {
      if (new Date(registro[id].ultima).getTime() < limite) delete registro[id];
    });
    localStorage.setItem(LLAVE, JSON.stringify(registro));
  }

  // { veces, ultima, huella } o null si nunca se confirmó en este equipo.
  function estado(ordenId) {
    return leerRegistro()[ordenId] || null;
  }

  // Lo que se preparó: si cambia, la orden se modificó después de imprimir.
  function huella(modelo) {
    return JSON.stringify(modelo.paquetes.map(p => [p.nombre, p.renglones]));
  }

  // ----------------------------------------------------------
  // TEXTO DE ANCHO FIJO
  // ----------------------------------------------------------

  const N = PAPEL.columnas;
  const raya = (c = "-") => c.repeat(N);

  function centrar(t) {
    const s = t.slice(0, N);
    return " ".repeat(Math.floor((N - s.length) / 2)) + s;
  }

  function dosColumnas(izq, der) {
    const espacio = N - izq.length - der.length;
    return espacio >= 1 ? izq + " ".repeat(espacio) + der : `${izq}\n${" ".repeat(Math.max(0, N - der.length))}${der}`;
  }

  // Parte un texto largo en renglones de N columnas, con sangría.
  function envolver(texto, sangria = 0, primera = sangria) {
    const palabras = String(texto).split(/\s+/).filter(Boolean);
    const lineas = [];
    let linea = " ".repeat(primera);
    let base = primera;

    palabras.forEach(p => {
      const libre = N - linea.length - (linea.trim() ? 1 : 0);
      if (p.length > libre && linea.trim()) {
        lineas.push(linea);
        linea = " ".repeat(sangria);
        base = sangria;
      }
      linea += (linea.length > base ? " " : "") + p;
    });

    if (linea.trim()) lineas.push(linea);
    return lineas;
  }

  function fecha(valor) {
    const d = valor ? new Date(valor) : new Date();
    return d.toLocaleString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  // `copia`: { numero, original } cuando es reimpresión.
  // `agregado`: true cuando el modelo trae solo lo que se agregó al editar.
  function texto(modelo, { copia = null, agregado = false } = {}) {
    const L = [];

    L.push(centrar("GORDITAS CUQUIS"));
    L.push(centrar("COMANDA COCINA"));

    if (copia) {
      L.push(raya("*"));
      L.push(centrar(`REIMPRESIÓN · COPIA ${copia.numero}`));
      L.push(centrar("NO PREPARAR DE NUEVO"));
      L.push(centrar(`Original ${fecha(copia.original)}`));
      L.push(raya("*"));
    } else if (agregado) {
      L.push(raya("*"));
      L.push(centrar("AGREGADO A LA ORDEN"));
      L.push(centrar("PREPARAR SOLO ESTO"));
      L.push(raya("*"));
    } else {
      L.push(raya());
    }

    L.push(dosColumnas(`ORDEN #${modelo.folio}`, modelo.origen.toUpperCase()));
    L.push(`Hora: ${fecha(modelo.creada)}`);
    if (modelo.cliente) L.push(...envolver(`Cliente: ${modelo.cliente}`, 2, 0));
    L.push(raya());

    modelo.paquetes.forEach((paquete, i) => {
      if (i > 0) L.push(raya());
      L.push(paquete.nombre.toUpperCase());

      paquete.renglones.forEach(r => {
        L.push(...envolver(`${r.cantidad} x ${r.nombre.toUpperCase()}`, 6, 1));
        if (r.tortilla) L.push(...envolver(r.tortilla, 6));
        if (r.guisos.length > 1) L.push(...envolver(r.guisos.join(" + "), 6));
        if (r.extras.length) L.push(...envolver(`Extra: ${r.extras.join(", ")}`, 6));
        if (r.nota) L.push(...envolver(`NOTA: ${r.nota}`, 6));
      });
    });

    if (modelo.excepciones || modelo.notas) {
      L.push(raya("="));
      if (modelo.excepciones) L.push(...envolver(`EXCEPCIONES: ${modelo.excepciones}`, 2, 0));
      if (modelo.notas) L.push(...envolver(`NOTAS: ${modelo.notas}`, 2, 0));
    }

    L.push(raya());
    if (modelo.totalGorditas > 0) {
      L.push(`TOTAL: ${modelo.totalGorditas} GORDITA${modelo.totalGorditas === 1 ? "" : "S"}`);
    }
    L.push(`Impresa: ${fecha()}`);
    L.push("");
    L.push("");

    return L.join("\n");
  }

  // ----------------------------------------------------------
  // ENVÍO: diálogo de impresión del navegador
  // ----------------------------------------------------------

  // Un iframe invisible con solo el texto, a la medida del papel. El
  // navegador abre su diálogo; ahí se elige la impresora térmica (o imprime
  // directo si el navegador corre con --kiosk-printing). Se resuelve cuando
  // el diálogo se cierra (impreso o cancelado: el navegador no dice cuál).
  //
  // `cabecera` y `pie` son HTML opcional alrededor del texto: el ticket de
  // venta (ticket.js) pone ahí el logo y el agradecimiento. El evento `load`
  // del iframe espera a que cargue la imagen antes de imprimir.
  function enviar(contenido, { titulo = "Comanda", cabecera = "", pie = "" } = {}) {
    return new Promise((resolver, rechazar) => {
      const marco = document.createElement("iframe");
      marco.setAttribute("aria-hidden", "true");
      marco.tabIndex = -1;
      marco.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0;visibility:hidden";

      // Fuente monoespaciada a la medida: N columnas en el área imprimible.
      const fuenteMm = (PAPEL.areaMm / PAPEL.columnas / 0.6).toFixed(2);

      marco.srcdoc = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>${ui.esc(titulo)}</title>
        <style>
          @page { size: ${PAPEL.anchoMm}mm auto; margin: 0; }
          html, body { margin: 0; padding: 0; background: #fff; color: #000; }
          pre, .cabecera, .pie { width: ${PAPEL.areaMm}mm; margin: 0 0 0 ${PAPEL.margenMm}mm; box-sizing: border-box; }
          pre { padding: 0 0 2mm;
                font: 700 ${fuenteMm}mm/1.25 Consolas, "Courier New", monospace;
                white-space: pre-wrap; word-break: break-word; }
          .cabecera, .pie { text-align: center; }
          .cabecera:empty, .pie:empty { display: none; }
          .cabecera img { display: block; width: 36mm; max-width: 100%; height: auto; margin: 0 auto 1mm; image-rendering: pixelated; }
          .pie { font: 800 4.2mm/1.2 Arial, sans-serif; }
          /* Espacio para cortar el papel sin perder la última línea */
          body::after { content: ""; display: block; height: 6mm; }
        </style></head><body><div class="cabecera">${cabecera}</div><pre></pre><div class="pie">${pie}</div></body></html>`;

      // Se resuelve en una tarea propia de esta ventana (setTimeout), no dentro
      // del `afterprint` del iframe: si no, lo que siga después de imprimir
      // queda ligado al iframe y, al quitarlo, el navegador rechaza esas
      // consultas ("The provided callback is no longer runnable"). Pasaba al
      // recargar la caja después de imprimir el corte.
      let terminado = false;
      const terminar = error => {
        if (terminado) return;
        terminado = true;
        setTimeout(() => {
          if (error) rechazar(error);
          else resolver();
          setTimeout(() => marco.remove(), 500);
        }, 0);
      };

      marco.addEventListener("load", () => {
        try {
          const ventana = marco.contentWindow;
          ventana.document.querySelector("pre").textContent = contenido;
          ventana.addEventListener("afterprint", () => terminar());
          ventana.focus();
          ventana.print();
          // En Chrome/Edge print() bloquea hasta cerrar el diálogo.
          setTimeout(() => terminar(), 300);
        } catch (error) {
          terminar(error);
        }
      });

      document.body.appendChild(marco);
    });
  }

  // ----------------------------------------------------------
  // FLUJO COMPLETO
  // ----------------------------------------------------------

  async function cargarModelo(ordenId) {
    const orden = await datos.ordenPorId(ordenId, "No se pudo leer la orden para la comanda");
    if (!orden) return null;

    const paquetes = await datos.paquetesDeOrden(ordenId);
    if (!paquetes) return null;

    let mesa = null;
    if (orden.tipo === "local" && orden.mesa_id) {
      mesa = await datos.mesaPorId(orden.mesa_id, "No se pudo leer la mesa de la orden");
    }

    return modeloOrden.paraCocina(orden, paquetes, mesa);
  }

  function veces(n) {
    return `${n} ${n === 1 ? "vez" : "veces"}`;
  }

  // Devuelve "impresa" | "sin-confirmar" | "cancelada" | "error".
  // Nunca toca la orden: si algo falla, la orden sigue guardada como estaba.
  async function imprimir(ordenId) {
    if (enCurso) return "cancelada";
    enCurso = true;

    try {
      const modelo = await cargarModelo(ordenId);
      if (!modelo) return "error";

      if (modelo.paquetes.length === 0) {
        await ui.alerta("La orden no tiene productos que preparar.", { titulo: "Comanda vacía", tono: "aviso" });
        return "cancelada";
      }

      const previo = estado(ordenId);
      let copia = null;

      // Una segunda impresión necesita un "sí" explícito y sale marcada.
      if (previo) {
        const cambio = previo.huella !== huella(modelo);
        const ok = await ui.dialogo({
          titulo: "Esta comanda ya se imprimió",
          mensaje: `Se confirmó ${veces(previo.veces)} en este equipo (última a las ${ui.hora(previo.ultima)}). La copia saldrá marcada como REIMPRESIÓN para que no se prepare dos veces.`
            + (cambio ? "\n\nLa orden cambió desde la última impresión: la copia trae la orden completa actual." : ""),
          tono: "aviso",
          nombreIcono: "copia",
          acciones: [
            { texto: "Cancelar", valor: false, clase: "btn-secundario" },
            { texto: "Reimprimir", valor: true, clase: "btn-primario", icono: "imprimir" }
          ]
        });
        if (!ok) return "cancelada";
        copia = { numero: previo.veces + 1, original: previo.primera || previo.ultima };
      }

      try {
        await enviar(texto(modelo, { copia }));
      } catch (error) {
        console.error("Error al imprimir la comanda", error);
        await ui.alerta("No se pudo abrir la impresión. La orden sigue guardada; reintenta desde Pedidos.", {
          titulo: "Error de impresión", tono: "peligro"
        });
        return "error";
      }

      // El navegador no sabe si salió el papel: lo confirma quien lo ve.
      const salio = await ui.dialogo({
        titulo: "¿Salió completa la comanda?",
        mensaje: "Revisa la impresora. Si se atoró, no hubo papel o cancelaste el diálogo, responde que no y vuelve a intentarlo.",
        tono: "info",
        nombreIcono: "imprimir",
        acciones: [
          { texto: "No salió", valor: false, clase: "btn-secundario" },
          { texto: "Sí, salió", valor: true, clase: "btn-exito", icono: "check" }
        ]
      });

      if (!salio) {
        ui.toast("Impresión sin confirmar. Puedes reintentar desde Pedidos.", "aviso");
        return "sin-confirmar";
      }

      const registro = leerRegistro();
      const ahora = new Date().toISOString();
      registro[ordenId] = {
        veces: (previo?.veces || 0) + 1,
        primera: previo?.primera || previo?.ultima || ahora,
        ultima: ahora,
        huella: huella(modelo)
      };
      guardarRegistro(registro);

      ui.toast(copia ? `Reimpresión ${copia.numero} registrada` : "Comanda impresa", "exito");
      return "impresa";
    } finally {
      enCurso = false;
    }
  }

  // Vista previa en pantalla. Solo imprime (y registra) si el operador lo
  // pide. `titulo` y `cerrar` dejan reutilizarla al guardar una orden.
  async function vistaPrevia(ordenId, { titulo, cerrar = "Cerrar" } = {}) {
    const modelo = await cargarModelo(ordenId);
    if (!modelo) return "error";

    const previo = estado(ordenId);
    const contenido = texto(modelo, previo ? { copia: { numero: previo.veces + 1, original: previo.primera || previo.ultima } } : {});

    const accion = await ui.dialogo({
      titulo: titulo || `Comanda #${modelo.folio}`,
      html: `<pre class="comanda-vista">${ui.esc(contenido)}</pre>`,
      tono: "info",
      nombreIcono: "nota",
      acciones: [
        { texto: cerrar, valor: false, clase: "btn-secundario" },
        { texto: previo ? "Reimprimir" : "Imprimir comanda", valor: true, clase: "btn-primario", icono: "imprimir" }
      ]
    });

    return accion ? imprimir(ordenId) : "cancelada";
  }

  // Comanda de lo agregado al editar una orden (tomar-orden.js). Recibe el
  // modelo ya recortado a lo nuevo. No entra al registro de impresiones: ese
  // registro es de la comanda completa y sirve para marcar sus copias.
  async function vistaPreviaAgregado(modelo, { titulo, cerrar = "Cerrar" } = {}) {
    const contenido = texto(modelo, { agregado: true });

    const imprimir = await ui.dialogo({
      titulo: titulo || `Agregado a la orden #${modelo.folio}`,
      mensaje: "La comanda lleva solo lo que se agregó.",
      html: `<pre class="comanda-vista">${ui.esc(contenido)}</pre>`,
      tono: "info",
      nombreIcono: "nota",
      acciones: [
        { texto: cerrar, valor: false, clase: "btn-secundario" },
        { texto: "Imprimir lo agregado", valor: true, clase: "btn-primario", icono: "imprimir" }
      ]
    });

    if (!imprimir) return "cancelada";

    try {
      await enviar(contenido, { titulo: `Agregado ${modelo.folio}` });
      ui.toast("Comanda de lo agregado enviada", "exito");
      return "impresa";
    } catch (error) {
      console.error("Error al imprimir lo agregado", error);
      await ui.alerta("No se pudo abrir la impresión. Los cambios sí se guardaron.", { titulo: "Error de impresión", tono: "peligro" });
      return "error";
    }
  }

  return { imprimir, vistaPrevia, vistaPreviaAgregado, estado, texto, enviar, PAPEL, formato: { raya, centrar, dosColumnas, envolver, fecha } };

})();
