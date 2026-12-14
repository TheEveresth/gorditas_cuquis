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
//   2. formato -> comandas.html(modelo): ancho fijo para el encabezado y las
//                 notas, letra grande para el cliente y las gorditas por clave
//                 (plan 020). comandas.texto(modelo) da lo mismo en texto plano.
//   3. envío   -> enviar(...): diálogo de impresión del navegador hacia la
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
  // Peso de la letra grande: normal. Si en la térmica sale tenue, 500.
  const PESO_GRANDE = 400;
  // En dos columnas la letra grande baja a 3.8 mm (4.2 en una sola).
  const GRANDE_COLUMNAS_MM = 3.8;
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
  // Sin las claves (plan 020): cambiar una clave en el catálogo no es cambiar
  // la orden, y así las huellas guardadas antes del plan siguen valiendo.
  function huella(modelo) {
    const sinClaves = ({ codigo, claveTortilla, cargoTortilla, clavesExtra, ...r }) => r;
    return JSON.stringify(modelo.paquetes.map(p => [p.nombre, p.renglones.map(sinClaves)]));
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
  // `ancho`: columnas disponibles; menos que N dentro de una columna de la
  // comanda en dos columnas.
  function envolver(texto, sangria = 0, primera = sangria, ancho = N) {
    const palabras = String(texto).split(/\s+/).filter(Boolean);
    const lineas = [];
    let linea = " ".repeat(primera);
    let base = primera;

    palabras.forEach(p => {
      const libre = ancho - linea.length - (linea.trim() ? 1 : 0);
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

  // Columnas de texto fijo dentro de una celda de la comanda en dos columnas:
  // la mitad del papel menos el espacio y la raya que las separan.
  const COLUMNAS_CELDA = 14;

  // "Paquete 3" -> "P3". Si el nombre no trae número, su lugar en la orden.
  function etiquetaPaquete(paquete, indice) {
    const numero = String(paquete.nombre || "").match(/(\d+)\s*$/);
    return `P${numero ? numero[1] : indice + 1}`;
  }

  // Las gorditas de un paquete, agrupadas por tortilla (la base primero),
  // como en el papel. `ancho`: columnas de texto fijo disponibles.
  function bloquePaquete(paquete, ancho) {
    const B = [];
    const chica = (...lineas) => lineas.forEach(texto => B.push({ tipo: "chica", texto }));
    const grande = (texto, cantidad = null, extra = "") => B.push({ tipo: "grande", texto, cantidad, extra });

    chica(paquete.nombre.toUpperCase());

    const tortillas = [];
    paquete.renglones.filter(r => r.esGordita).forEach(r => {
      let t = tortillas.find(x => x.nombre === r.tortilla);
      if (!t) tortillas.push(t = { nombre: r.tortilla, cargo: r.cargoTortilla, renglones: [] });
      // Iguales (mismos guisos, extras y nota) se suman: "2 FQ", como en el papel.
      const llave = JSON.stringify([r.guisos, r.extras, r.nota]);
      const igual = t.renglones.find(x => x.llave === llave);
      if (igual) igual.cantidad += r.cantidad;
      else t.renglones.push({ ...r, llave });
    });
    tortillas.sort((a, b) => a.cargo - b.cargo);

    tortillas.forEach(t => {
      if (t.nombre) grande(t.nombre.toUpperCase(), null, "tortilla");
      t.renglones.forEach(r => {
        // Sin clave en algún guiso: sus nombres completos. Los extras van en
        // el mismo renglón, entre paréntesis para no confundirlos con un
        // guiso: "FQ (PG)".
        const extras = r.extras.length ? ` (${(r.clavesExtra.length ? r.clavesExtra : r.extras).join(", ")})` : "";
        grande((r.codigo || r.guisos.join(" + ")) + extras, r.cantidad);
        if (r.nota) chica(...envolver(`NOTA: ${r.nota}`, 2, 2, ancho));
      });
    });

    return B;
  }

  // La comanda se arma como piezas: `chica` es texto de ancho fijo (32
  // columnas, como siempre) y `grande` es letra proporcional del tamaño del
  // "Gracias" del ticket, sin negrita, para lo que la cocina lee de lejos: el
  // cliente y las gorditas por clave (plan 020). Las piezas chicas seguidas
  // se juntan en un solo <pre>.
  //
  // `copia`: { numero, original } cuando es reimpresión.
  // `agregado`: true cuando el modelo trae solo lo que se agregó al editar.
  function piezas(modelo, { copia = null, agregado = false } = {}) {
    const P = [];
    const chica = (...lineas) => lineas.forEach(texto => P.push({ tipo: "chica", texto }));
    const grande = (texto, cantidad = null, extra = "") => P.push({ tipo: "grande", texto, cantidad, extra });

    chica(centrar("GORDITAS CUQUIS"), centrar("COMANDA COCINA"));

    if (copia) {
      chica(raya("*"), centrar(`REIMPRESIÓN · COPIA ${copia.numero}`), centrar("NO PREPARAR DE NUEVO"),
        centrar(`Original ${fecha(copia.original)}`), raya("*"));
    } else if (agregado) {
      chica(raya("*"), centrar("AGREGADO A LA ORDEN"), centrar("PREPARAR SOLO ESTO"), raya("*"));
    } else {
      chica(raya());
    }

    chica(dosColumnas(`ORDEN #${modelo.folio}`, modelo.origen.toUpperCase()), `Hora: ${fecha(modelo.creada)}`);
    if (modelo.cliente) {
      chica(raya());
      grande(modelo.cliente);
    }
    chica(raya());

    // Solo los paquetes con gorditas van a la parte de cocina. Con dos o
    // más, en dos columnas (el 3 debajo del 1), con la letra un poco más chica
    // para que quepa; lo demás (bebidas, postres) va aparte al final, con el
    // paquete al que pertenece: P1, P2.
    const conGorditas = modelo.paquetes.filter(p => p.renglones.some(r => r.esGordita));
    const enColumnas = conGorditas.length >= 2;

    if (enColumnas) {
      for (let i = 0; i < conGorditas.length; i += 2) {
        if (i > 0) chica(raya());
        P.push({ tipo: "columnas", celdas: conGorditas.slice(i, i + 2).map(p => bloquePaquete(p, COLUMNAS_CELDA)) });
      }
    } else {
      conGorditas.forEach(p => P.push(...bloquePaquete(p, N)));
    }

    const otros = modelo.paquetes.flatMap((p, i) => p.renglones
      .filter(r => !r.esGordita)
      .map(r => ({ r, etiqueta: etiquetaPaquete(p, i) })));
    const variosPaquetes = modelo.paquetes.length > 1;

    if (otros.length) {
      if (conGorditas.length) chica(raya());
      chica("BEBIDAS Y OTROS");
      otros.forEach(({ r, etiqueta }) => {
        const marca = variosPaquetes ? ` ${etiqueta}` : "";
        const lineas = envolver(`${r.cantidad} x ${r.nombre.toUpperCase()}`, 5, 1, N - marca.length);
        lineas[0] = lineas[0].padEnd(N - marca.length) + marca;
        chica(...lineas);
        if (r.tortilla) chica(...envolver(r.tortilla, 5));
        if (r.extras.length) chica(...envolver(`Extra: ${r.extras.join(", ")}`, 5));
        if (r.nota) chica(...envolver(`NOTA: ${r.nota}`, 5));
      });
    }

    if (modelo.excepciones || modelo.notas) {
      chica(raya("="));
      if (modelo.excepciones) chica(...envolver(`EXCEPCIONES: ${modelo.excepciones}`, 2, 0));
      if (modelo.notas) chica(...envolver(`NOTAS: ${modelo.notas}`, 2, 0));
    }

    chica(raya());
    if (modelo.totalGorditas > 0) {
      chica(`TOTAL: ${modelo.totalGorditas} GORDITA${modelo.totalGorditas === 1 ? "" : "S"}`);
    }
    chica(`Impresa: ${fecha()}`);

    return P;
  }

  // Texto plano de la comanda (todo en ancho fijo). Para registro y pruebas.
  // Las dos columnas se ponen lado a lado, separadas por "|".
  function lineasTexto(lista) {
    return lista.flatMap(p => {
      if (p.tipo === "chica") return [p.texto];
      if (p.tipo === "grande") return [p.cantidad != null ? `${p.cantidad}  ${p.texto}` : p.texto];
      const [izq, der = []] = p.celdas.map(lineasTexto);
      return Array.from({ length: Math.max(izq.length, der.length) }, (_, i) =>
        `${(izq[i] || "").padEnd(COLUMNAS_CELDA)} | ${der[i] || ""}`.trimEnd());
    });
  }

  function texto(modelo, opciones) {
    return lineasTexto(piezas(modelo, opciones)).join("\n") + "\n\n";
  }

  // El mismo contenido en HTML, para el papel y para la vista previa.
  function htmlDe(lista) {
    const salida = [];
    let pre = [];
    const cerrarPre = () => {
      if (pre.length) salida.push(`<pre>${ui.esc(pre.join("\n"))}</pre>`);
      pre = [];
    };

    lista.forEach(p => {
      if (p.tipo === "chica") return pre.push(p.texto);
      cerrarPre();
      if (p.tipo === "columnas") {
        salida.push(`<div class="comanda-columnas">${p.celdas.map(c => `<div class="comanda-celda">${htmlDe(c)}</div>`).join("")}</div>`);
        return;
      }
      const clase = `comanda-grande${p.cantidad == null ? " comanda-grande-sola" : ""}${p.extra ? ` comanda-grande-${p.extra}` : ""}`;
      // Una combinada larga se parte después de un "+", no a media clave.
      const textoHtml = ui.esc(p.texto).replace(/\+/g, "+<wbr>");
      salida.push(p.cantidad != null
        ? `<div class="${clase}"><span class="comanda-cantidad">${ui.esc(p.cantidad)}</span><span>${textoHtml}</span></div>`
        : `<div class="${clase}">${textoHtml}</div>`);
    });
    cerrarPre();

    return salida.join("");
  }

  function html(modelo, opciones) {
    return htmlDe(piezas(modelo, opciones));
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
  // `cuerpo`: HTML ya escapado en lugar del texto (la comanda con letra
  // grande, html()). Sin él, `contenido` va como texto en un <pre>.
  function enviar(contenido, { titulo = "Comanda", cabecera = "", pie = "", cuerpo = "" } = {}) {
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
          pre, .cabecera, .pie, .comanda-grande { width: ${PAPEL.areaMm}mm; margin: 0 0 0 ${PAPEL.margenMm}mm; box-sizing: border-box; }
          pre { padding: 0 0 2mm;
                font: 700 ${fuenteMm}mm/1.25 Consolas, "Courier New", monospace;
                white-space: pre-wrap; word-break: break-word; }
          .cabecera, .pie { text-align: center; }
          .cabecera:empty, .pie:empty { display: none; }
          .cabecera img { display: block; width: 36mm; max-width: 100%; height: auto; margin: 0 auto 1mm; image-rendering: pixelated; }
          .pie { font: 800 4.2mm/1.2 Arial, sans-serif; }
          /* Comanda (plan 020): el tamaño del "Gracias", sin negrita */
          .cuerpo pre { padding: 0; }
          .cuerpo > pre:last-child { padding-bottom: 2mm; }
          .comanda-grande { font: ${PESO_GRANDE} 4.2mm/1.25 Arial, sans-serif; padding: 0.4mm 0;
                            display: grid; grid-template-columns: auto 1fr; column-gap: 2.5mm;
                            overflow-wrap: anywhere; }
          .comanda-grande-sola { display: block; }
          .comanda-cantidad { min-width: 5mm; text-align: right; }
          .comanda-grande-tortilla { margin-top: 1mm; text-decoration: underline; text-underline-offset: 0.8mm; }
          /* Dos columnas: el 3 debajo del 1; letra grande a 3.8 mm para que quepa */
          .comanda-columnas { width: ${PAPEL.areaMm}mm; margin: 0 0 0 ${PAPEL.margenMm}mm;
                              display: grid; grid-template-columns: 1fr 1fr; }
          .comanda-celda { min-width: 0; padding: 0.5mm 0 1mm; }
          .comanda-celda + .comanda-celda { border-left: 0.3mm solid #000; padding-left: 1.5mm; }
          .comanda-celda pre, .comanda-celda .comanda-grande { width: auto; margin: 0; padding-bottom: 0; }
          .comanda-celda .comanda-grande { font-size: ${GRANDE_COLUMNAS_MM}mm; column-gap: 1.5mm; }
          .comanda-celda .comanda-cantidad { min-width: 3mm; }
          /* Espacio para cortar el papel sin perder la última línea */
          body::after { content: ""; display: block; height: 6mm; }
        </style></head><body><div class="cabecera">${cabecera}</div>${cuerpo ? `<div class="cuerpo">${cuerpo}</div>` : "<pre></pre>"}<div class="pie">${pie}</div></body></html>`;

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
          if (!cuerpo) ventana.document.querySelector("pre").textContent = contenido;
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
        await enviar(texto(modelo, { copia }), { cuerpo: html(modelo, { copia }) });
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
    const contenido = html(modelo, previo ? { copia: { numero: previo.veces + 1, original: previo.primera || previo.ultima } } : {});

    const accion = await ui.dialogo({
      titulo: titulo || `Comanda #${modelo.folio}`,
      html: `<div class="comanda-papel">${contenido}</div>`,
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
    const cuerpo = html(modelo, { agregado: true });

    const imprimir = await ui.dialogo({
      titulo: titulo || `Agregado a la orden #${modelo.folio}`,
      mensaje: "La comanda lleva solo lo que se agregó.",
      html: `<div class="comanda-papel">${cuerpo}</div>`,
      tono: "info",
      nombreIcono: "nota",
      acciones: [
        { texto: cerrar, valor: false, clase: "btn-secundario" },
        { texto: "Imprimir lo agregado", valor: true, clase: "btn-primario", icono: "imprimir" }
      ]
    });

    if (!imprimir) return "cancelada";

    try {
      await enviar(contenido, { titulo: `Agregado ${modelo.folio}`, cuerpo });
      ui.toast("Comanda de lo agregado enviada", "exito");
      return "impresa";
    } catch (error) {
      console.error("Error al imprimir lo agregado", error);
      await ui.alerta("No se pudo abrir la impresión. Los cambios sí se guardaron.", { titulo: "Error de impresión", tono: "peligro" });
      return "error";
    }
  }

  return { imprimir, vistaPrevia, vistaPreviaAgregado, estado, texto, html, enviar, PAPEL, formato: { raya, centrar, dosColumnas, envolver, fecha } };

})();
