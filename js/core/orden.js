// ============================================================
// MODELO DE PRESENTACIÓN DE UNA ORDEN
// ============================================================
// Traduce lo que viene de la base (ordenes, orden_paquetes, orden_items,
// orden_item_modificadores) a lo que necesita leer una persona: de dónde es
// la orden, en qué estado de preparación va y qué lleva cada renglón
// (tortilla, guisos, extras, nota), sin precios.
//
// Lo usan el seguimiento de pedidos, el panel y la comanda impresa; un KDS
// futuro leería lo mismo. No consulta la base ni pinta: solo transforma.
// Depende de `ui` (folio y hora). Define el global `modeloOrden`.

const modeloOrden = (() => {

  // Los valores que permite el check de `estado_preparacion`. El tono es solo
  // apoyo visual: el texto siempre va.
  //
  // Una orden de mesa (plan 015) va: pendiente -> servido ("Comiendo") ->
  // listo ("Listo para cobrar", pidió la cuenta) -> entregado (al cobrar).
  // Para llevar sigue: en_produccion -> listo ("Lista") -> entregado.
  const ESTADOS = {
    pendiente:     { texto: "Pendiente",      tono: "aviso" },
    en_produccion: { texto: "En preparación", tono: "info" },
    servido:       { texto: "Comiendo",       tono: "info" },
    listo:         { texto: "Lista",          tono: "exito" },
    entregado:     { texto: "Entregada",      tono: "" }
  };

  const ESTADOS_MESA = {
    pendiente:     { texto: "Por preparar",      tono: "aviso" },
    en_produccion: { texto: "Por preparar",      tono: "aviso" },
    listo:         { texto: "Listo para cobrar", tono: "exito" }
  };

  // `tipo` opcional: con "local" se usan los textos de mesa.
  function estado(valor, tipo) {
    const deMesa = tipo === "local" ? ESTADOS_MESA[valor] : null;
    return deMesa || ESTADOS[valor] || { texto: valor || "Sin estado", tono: "" };
  }

  // Lo que sigue para una orden abierta: { valor, texto, icono } o null.
  // La base aplica la misma regla en cambiar_estado_preparacion_sesion (plan 021):
  // si cambia aquí, cambia allá.
  function siguienteEstado(orden) {
    const actual = orden.estado_preparacion;
    if (actual === "listo" || actual === "entregado") return null;

    if (orden.tipo === "local") {
      return actual === "servido"
        ? { valor: "listo", texto: "Pidió la cuenta", icono: "dinero" }
        : { valor: "servido", texto: "Marcar servida", icono: "check" };
    }

    return { valor: "listo", texto: "Marcar lista", icono: "check" };
  }

  // "Mesa 3" o "Para llevar". `mesa` es opcional (si la orden no trae la
  // relación `mesas` embebida).
  function origen(orden, mesa) {
    if (orden.tipo !== "local") return "Para llevar";
    const numero = mesa?.numero ?? orden.mesas?.numero;
    return numero ? `Mesa ${numero}` : "Mesa";
  }

  // Número de orden que ve la gente (ver ui.folio).
  function numero(orden) {
    return ui.folio(orden);
  }

  function cliente(orden) {
    return orden.nombre_cliente || orden.referencia || "";
  }

  // Un renglón como lo lee la cocina. La "Combinada" no tiene grupo: es
  // dinero, no ingrediente, y no sale.
  function renglon(item) {
    const mods = item.orden_item_modificadores || [];
    const deGrupo = g => mods.filter(m => m.modificadores?.grupo === g).map(m => m.nombre);

    const guisos = deGrupo("guiso");
    // Claves de la comanda (plan 020), del catálogo vigente: null si falta alguna.
    const clavesDe = g => {
      const claves = mods.filter(m => m.modificadores?.grupo === g).map(m => m.modificadores.clave || null);
      return claves.length && claves.every(Boolean) ? claves : null;
    };
    const clavesGuiso = clavesDe("guiso");
    const producto = item.nombre_personalizado || item.productos?.nombre || item.nombre || "Producto";

    let nombre = producto;
    if (guisos.length === 1) nombre = `${producto} de ${guisos[0]}`;
    if (guisos.length > 1) nombre = `${producto} combinada`;

    return {
      cantidad: Number(item.cantidad) || 0,
      nombre,
      tortilla: deGrupo("tortilla")[0] || "",
      guisos,
      extras: deGrupo("extra"),
      nota: item.notas || "",
      esGordita: guisos.length > 0,
      // "R+Q" para la comanda; "" si algún guiso no tiene clave (sale el nombre).
      codigo: clavesGuiso ? clavesGuiso.join("+") : "",
      claveTortilla: clavesDe("tortilla")?.[0] || "",
      // La tortilla base (sin cargo, maíz) va primero en la comanda.
      cargoTortilla: Number(mods.find(m => m.modificadores?.grupo === "tortilla")?.precio_delta) || 0,
      clavesExtra: clavesDe("extra") || []
    };
  }

  // Una línea corta de lo que lleva: "Harina · Rajas + Frijoles · Extra: Pico".
  function detalle(r) {
    const partes = [];
    if (r.tortilla) partes.push(r.tortilla);
    if (r.guisos.length > 1) partes.push(r.guisos.join(" + "));
    if (r.extras.length) partes.push(`Extra: ${r.extras.join(", ")}`);
    return partes.join(" · ");
  }

  // La orden completa para la cocina. `paquetes` es lo que devuelve
  // datos.paquetesDeOrden (con sus renglones). Los paquetes vacíos no salen.
  function paraCocina(orden, paquetes, mesa) {
    const bloques = (paquetes || [])
      .map(p => ({ nombre: p.nombre, renglones: (p.orden_items || []).map(renglon) }))
      .filter(p => p.renglones.length > 0);

    const totalGorditas = bloques
      .flatMap(p => p.renglones)
      .filter(r => r.esGordita)
      .reduce((s, r) => s + r.cantidad, 0);

    return {
      id: orden.id,
      folio: numero(orden),
      tipo: orden.tipo,
      origen: origen(orden, mesa),
      cliente: cliente(orden),
      creada: orden.created_at,
      excepciones: orden.excepciones || "",
      notas: orden.notas || "",
      paquetes: bloques,
      totalGorditas
    };
  }

  return { estado, siguienteEstado, origen, cliente, numero, renglon, detalle, paraCocina };

})();
