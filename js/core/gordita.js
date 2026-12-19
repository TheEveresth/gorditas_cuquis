// ============================================================
// GORDITA: precio y configurador (plan 013)
// ============================================================
// Lo usan tomar-orden y pos. Vive aqui para que el precio de la gordita se
// arme en UN solo lugar: si cambia una regla, se cambia aqui.
//
// La gordita es UN producto con grupos de modificadores (tortilla, guiso,
// extra). En la rejilla se pinta un boton por guiso: "Gordita de rajas" es la
// gordita con ese guiso ya elegido, no un producto aparte. El cajero no decide
// la comision: la arma armarPrecio() con el catalogo
// (.docs/001_arquitectura/reglas-negocio.md).
//
// Depende de `ui` y `datos`: se carga despues de datos.js y antes de la
// pantalla. No guarda nada: le entrega la gordita armada a quien abrio el
// configurador, y la pantalla decide si va al carrito (tomar-orden) o directo
// a la cuenta (pos). La rejilla del catalogo la pinta js/core/catalogo.js.
//
// Uso:
//   await gorditas.cargar();                       // una vez, al iniciar
//   gorditas.abrir(producto, guiso, { alAgregar, categoria, edicion });
//   gorditas.estandar(producto, guiso);            // la de maiz, sin extras
//
// `alAgregar(g)` recibe:
//   { producto_id, nombre, detalle, clave, modificadores, seleccion, notas,
//     precio_unitario, cantidad }
// `modificadores` es lo que va a orden_item_modificadores, con el precio_delta
// QUE SE COBRO: precio_unitario = precio_venta + suma de los precio_delta.
// `seleccion` son los ids elegidos por grupo, para volver a editarla.

const gorditas = (() => {

  // { grupos, modificadores, excepciones }. Mientras sea null no se pinta
  // ninguna gordita: no se cobra a ciegas.
  let catalogo = null;

  // Lo que se esta configurando:
  // { producto, original, elegidos: { <grupo>: [mod] }, cantidad, alAgregar, editando }
  let actual = null;

  // --------------------------------------------------------------
  // CATALOGO Y PRECIO
  // --------------------------------------------------------------

  function llevaGuisos(producto) {
    return Array.isArray(producto.grupos_modificadores)
      && producto.grupos_modificadores.includes("guiso");
  }

  function grupo(clave) {
    return catalogo.grupos.find(g => g.clave === clave);
  }

  // Vienen ordenados por precio_delta (Maiz antes que Harina).
  function modsDe(clave) {
    return catalogo.modificadores.filter(m => m.grupo === clave);
  }

  // Los guisos se muestran por nombre, para encontrarlos rapido.
  function guisosOrdenados() {
    return [...modsDe("guiso")].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }

  // "Gordita de rajas, frijoles rojos y chicharrón"
  function nombre(producto, guisos) {
    const nombres = guisos.map(g => g.nombre.toLowerCase());
    const lista = nombres.length > 1
      ? `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`
      : nombres[0];

    return `${producto.nombre} de ${lista}`;
  }

  // La tortilla mas barata (Maiz) viene marcada.
  function eleccionInicial(producto, guiso) {
    const elegidos = {};

    producto.grupos_modificadores.forEach(clave => {
      elegidos[clave] = [];
    });

    if (elegidos.tortilla) {
      const tortillas = modsDe("tortilla");
      if (tortillas.length > 0) elegidos.tortilla = [tortillas[0]];
    }

    elegidos.guiso = [guiso];
    return elegidos;
  }

  function esParejaSinComision(a, b) {
    return catalogo.excepciones.some(e =>
      (e.modificador_id === a.id && e.con_modificador_id === b.id) ||
      (e.modificador_id === b.id && e.con_modificador_id === a.id)
    );
  }

  // Devuelve { precio, renglones }.
  // Con dos o mas del mismo grupo y precio_combinada > 0, se cobra la combinada
  // una vez EN LUGAR de los deltas; salvo que sean exactamente dos y formen una
  // pareja sin comision, que no cobra nada.
  // Aqui solo se muestra: lo que se cobra lo calcula la base con la misma regla
  // (precio_renglon, plan 021). Si cambia aqui, cambia alla.
  function armarPrecio(producto, elegidos) {
    const renglones = [];

    const claves = [...producto.grupos_modificadores].sort((a, b) => {
      const ga = grupo(a), gb = grupo(b);
      return (ga ? ga.orden : 0) - (gb ? gb.orden : 0);
    });

    claves.forEach(clave => {
      const g = grupo(clave);
      const sel = elegidos[clave] || [];
      const combinada = g ? Number(g.precio_combinada) : 0;

      if (sel.length >= 2 && combinada > 0) {
        sel.forEach(m => renglones.push({ modificador_id: m.id, nombre: m.nombre, precio_delta: 0 }));

        const pareja = sel.length === 2 && esParejaSinComision(sel[0], sel[1]);

        if (!pareja) {
          renglones.push({ modificador_id: null, nombre: "Combinada", precio_delta: combinada });
        }
        return;
      }

      sel.forEach(m => renglones.push({
        modificador_id: m.id,
        nombre: m.nombre,
        precio_delta: Number(m.precio_delta)
      }));
    });

    const precio = Number(producto.precio_venta)
      + renglones.reduce((s, r) => s + r.precio_delta, 0);

    return { precio, renglones };
  }

  // Texto corto de lo que lleva: "Harina +$1 · Combinada +$2".
  // La tortilla siempre; los guisos ya van en el nombre, salvo el que cobra.
  function detalle(renglones, nota) {
    const esTortilla = r => modsDe("tortilla").some(m => m.id === r.modificador_id);

    const partes = renglones
      .filter(r => esTortilla(r) || r.precio_delta !== 0)
      .map(r => r.precio_delta !== 0 ? `${r.nombre} +$${r.precio_delta.toFixed(0)}` : r.nombre);

    if (nota) partes.push(`Nota: ${nota}`);
    return partes.join(" · ");
  }

  // --------------------------------------------------------------
  // ARMAR LO QUE SE LE ENTREGA A LA PANTALLA
  // --------------------------------------------------------------

  // `seleccion` guarda los ids elegidos por grupo: con eso se vuelve a abrir el
  // configurador para editar la gordita en tomar-orden.
  function armar(producto, elegidos, nota, cantidad) {
    const { precio, renglones } = armarPrecio(producto, elegidos);

    const seleccion = {};
    Object.keys(elegidos).forEach(clave => {
      seleccion[clave] = elegidos[clave].map(m => m.id);
    });

    return {
      producto_id: producto.id,
      nombre: nombre(producto, elegidos.guiso),
      detalle: detalle(renglones, nota),
      // Dos gorditas con la misma clave son la misma: sirve para juntarlas.
      clave: JSON.stringify([renglones.map(r => [r.modificador_id, r.nombre, r.precio_delta]), nota]),
      modificadores: renglones,
      seleccion,
      notas: nota || null,
      precio_unitario: precio,
      cantidad
    };
  }

  // La gordita estándar de un guiso (tortilla de maíz, sin extras ni nota):
  // es la misma elección con la que abre el configurador. La usa el botón de
  // adición rápida del catálogo.
  function estandar(producto, guiso) {
    return armar(producto, eleccionInicial(producto, guiso), "", 1);
  }

  // --------------------------------------------------------------
  // CONFIGURADOR (diálogo de dos columnas)
  // --------------------------------------------------------------

  const $ = id => document.getElementById(id);
  const MAX_CANTIDAD = 99;

  // El marcado vive aquí y no en cada .html: se monta la primera vez que se abre.
  function montarPanel() {
    if ($("modalGordita")) return;

    document.body.insertAdjacentHTML("beforeend", `
      <div id="modalGordita" class="modal-fondo oculto">
        <div class="dialogo configurador" role="dialog" aria-modal="true" aria-labelledby="cfgTitulo">
          <header class="dialogo-cabecera">
            <div>
              <h2 id="cfgTitulo">Gordita</h2>
              <p id="cfgSubtitulo"></p>
            </div>
            <button type="button" class="btn btn-fantasma btn-icono" id="cfgCerrar" aria-label="Cerrar sin agregar">${ui.icono("cerrar")}</button>
          </header>

          <div class="dialogo-cuerpo">
            <div class="config-opciones">
              <fieldset class="config-grupo" id="cfgTortillaGrupo">
                <legend class="config-grupo-cabecera"><h3>Tortilla</h3><span class="config-regla">Elige una</span></legend>
                <div class="config-rejilla" id="cfgTortillas" role="radiogroup" aria-label="Tortilla"></div>
              </fieldset>

              <fieldset class="config-grupo">
                <legend class="config-grupo-cabecera"><h3>Guisos</h3><span class="config-regla" id="cfgReglaGuisos" aria-live="polite"></span></legend>
                <div class="config-rejilla" id="cfgGuisos" role="group" aria-label="Guisos"></div>
              </fieldset>

              <fieldset class="config-grupo" id="cfgExtraGrupo">
                <legend class="config-grupo-cabecera"><h3>Extras</h3><span class="config-regla">Opcionales</span></legend>
                <div class="config-rejilla" id="cfgExtras" role="group" aria-label="Extras"></div>
              </fieldset>

              <div class="campo">
                <label class="campo-etiqueta" for="cfgNota">Nota para cocina</label>
                <input type="text" id="cfgNota" class="entrada" maxlength="140" placeholder="Ej. rajas solas, bien dorada" autocomplete="off">
                <span class="campo-ayuda">Quitar un ingrediente no cambia el precio.</span>
              </div>
            </div>

            <aside class="config-resumen" aria-label="Resumen">
              <h3>Resumen</h3>
              <dl class="resumen-lista" id="cfgResumen"></dl>
              <div class="desglose" id="cfgDesglose" aria-live="polite"></div>
            </aside>
          </div>

          <footer class="dialogo-pie config-pie">
            <div class="config-pie-total">
              <div class="cantidad" role="group" aria-label="Cantidad">
                <button type="button" id="cfgMenos" aria-label="Una menos">${ui.icono("menos", "icono-sm")}</button>
                <output id="cfgCantidad" aria-live="polite">1</output>
                <button type="button" id="cfgMas" aria-label="Una más">${ui.icono("mas", "icono-sm")}</button>
              </div>
              <div>
                <span class="texto-tenue texto-sm">Total</span><br>
                <strong id="cfgTotal">$0.00</strong>
              </div>
            </div>
            <div class="config-pie-acciones">
              <button type="button" class="btn btn-secundario btn-lg" id="cfgCancelar">Cancelar</button>
              <button type="button" class="btn btn-primario btn-lg" id="cfgAgregar">Agregar a la orden</button>
            </div>
          </footer>
        </div>
      </div>
    `);

    $("cfgCerrar").addEventListener("click", () => cerrar());
    $("cfgCancelar").addEventListener("click", () => cerrar());
    $("cfgAgregar").addEventListener("click", agregar);
    $("cfgMenos").addEventListener("click", () => cambiarCantidad(-1));
    $("cfgMas").addEventListener("click", () => cambiarCantidad(1));
    $("cfgNota").addEventListener("input", pintarResumen);
    $("cfgNota").addEventListener("keydown", e => {
      if (e.key === "Enter") agregar();
    });
  }

  // opciones:
  //   alAgregar(armada)  obligatorio
  //   categoria          texto del subtítulo
  //   edicion            { seleccion, notas, cantidad } para editar una ya agregada
  function abrir(producto, guiso, opciones) {
    if (!catalogo) return;
    montarPanel();

    const { alAgregar, categoria = "", edicion = null } = opciones;
    let elegidos = eleccionInicial(producto, guiso);

    if (edicion && edicion.seleccion) {
      elegidos = {};
      producto.grupos_modificadores.forEach(clave => {
        elegidos[clave] = (edicion.seleccion[clave] || [])
          .map(id => catalogo.modificadores.find(m => m.id === id))
          .filter(Boolean);
      });
      if (elegidos.guiso.length === 0) elegidos.guiso = [guiso];
    }

    actual = {
      producto,
      original: guiso,
      elegidos,
      cantidad: edicion ? Math.max(1, Number(edicion.cantidad) || 1) : 1,
      alAgregar,
      editando: Boolean(edicion)
    };

    $("cfgNota").value = edicion?.notas || "";
    $("cfgSubtitulo").innerText = [
      categoria,
      `Precio base ${ui.dinero(producto.precio_venta)}`
    ].filter(Boolean).join(" · ");
    $("cfgAgregar").innerText = actual.editando ? "Guardar cambios" : "Agregar a la orden";

    pintar();
    actual.cerrarModal = ui.abrirModal($("modalGordita"), {
      foco: "#cfgAgregar",
      alCerrar: () => { actual = null; }
    });
  }

  // Cancelar, Escape o clic fuera: no se toca la orden.
  function cerrar() {
    if (actual && actual.cerrarModal) actual.cerrarModal();
    actual = null;
  }

  function cambiarCantidad(delta) {
    if (!actual) return;
    actual.cantidad = Math.min(MAX_CANTIDAD, Math.max(1, actual.cantidad + delta));
    pintarPie();
  }

  // Tocar un modificador: en un grupo de uno lo reemplaza; en los demás lo
  // pone o lo quita, respetando mínimo y máximo del grupo (de la base).
  function elegir(clave, modId) {
    const g = grupo(clave);
    const mod = catalogo.modificadores.find(m => m.id === modId);
    const sel = actual.elegidos[clave];

    if (!g || !mod || !sel) return;

    const yaEsta = sel.some(m => m.id === modId);

    if (g.maximo === 1) {
      actual.elegidos[clave] = [mod];
    } else if (yaEsta) {
      if (sel.length > g.minimo) {
        actual.elegidos[clave] = sel.filter(m => m.id !== modId);
      } else {
        ui.toast(`Elige al menos ${g.minimo} ${g.nombre.toLowerCase()}. Para cambiarlo, marca otro primero.`, "aviso");
      }
    } else if (g.maximo === null || sel.length < g.maximo) {
      sel.push(mod);
    }

    pintar();
  }

  // Una opción: botón con rol de radio o casilla, su marca y su precio.
  function opcion(clave, mod, { elegido, tipo, precio, deshabilitado, ayuda }) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "opcion";
    btn.setAttribute("role", tipo);
    btn.setAttribute("aria-checked", String(elegido));
    btn.disabled = Boolean(deshabilitado);
    if (ayuda) btn.title = ayuda;

    btn.innerHTML = `
      <span class="opcion-marca">${ui.icono("check")}</span>
      <span class="opcion-texto">${ui.esc(mod.nombre)}</span>
      ${precio ? `<span class="opcion-precio">${ui.esc(precio)}</span>` : ""}`;

    btn.addEventListener("click", () => elegir(clave, mod.id));
    return btn;
  }

  // Corto, para que quepa en la opción: "+$1", "+$2.50".
  function deltaCorto(delta) {
    return `+$${Number.isInteger(delta) ? delta : delta.toFixed(2)}`;
  }

  function deltaTexto(mod) {
    const delta = Number(mod.precio_delta);
    return delta > 0 ? deltaCorto(delta) : "";
  }

  function pintarGrupoSimple(clave, contId, grupoId, tipo) {
    const elegidos = actual.elegidos[clave];
    const mods = modsDe(clave);
    const cont = $(contId);
    cont.innerHTML = "";

    const visible = Boolean(elegidos) && mods.length > 0;
    $(grupoId).classList.toggle("oculto", !visible);
    if (!visible) return;

    mods.forEach(mod => {
      cont.appendChild(opcion(clave, mod, {
        elegido: elegidos.some(m => m.id === mod.id),
        tipo,
        precio: deltaTexto(mod)
      }));
    });
  }

  function pintarGuisos() {
    const g = grupo("guiso");
    const sel = actual.elegidos.guiso;
    const lleno = g.maximo !== null && sel.length >= g.maximo;
    const combinada = Number(g.precio_combinada);

    const regla = $("cfgReglaGuisos");
    regla.classList.toggle("lleno", lleno);
    regla.innerText = lleno
      ? `Máximo ${g.maximo}: quita uno para cambiar`
      : g.maximo === null
        ? `Elige al menos ${g.minimo}`
        : `Elige de ${g.minimo} a ${g.maximo} · ${sel.length} elegido${sel.length === 1 ? "" : "s"}`;

    const cont = $("cfgGuisos");
    cont.innerHTML = "";

    guisosOrdenados().forEach(mod => {
      const elegido = sel.some(m => m.id === mod.id);
      const delta = Number(mod.precio_delta);

      cont.appendChild(opcion("guiso", mod, {
        elegido,
        tipo: "checkbox",
        // La comisión del guiso solo aplica si va solo; combinada cobra aparte.
        precio: delta > 0 ? `${deltaCorto(delta)} sola` : "",
        deshabilitado: lleno && !elegido,
        ayuda: lleno && !elegido ? `Ya hay ${g.maximo} guisos` : (combinada > 0 && delta > 0 ? "La comisión solo se cobra si es el único guiso" : "")
      }));
    });
  }

  function pintar() {
    const { producto, elegidos } = actual;

    $("cfgTitulo").innerText = nombre(producto, elegidos.guiso);
    pintarGrupoSimple("tortilla", "cfgTortillas", "cfgTortillaGrupo", "radio");
    pintarGuisos();
    pintarGrupoSimple("extra", "cfgExtras", "cfgExtraGrupo", "checkbox");
    pintarResumen();
  }

  function faltante() {
    for (const clave of Object.keys(actual.elegidos)) {
      const g = grupo(clave);
      if (g && actual.elegidos[clave].length < g.minimo) {
        return `Elige ${g.nombre.toLowerCase()}`;
      }
    }
    return "";
  }

  function pintarResumen() {
    if (!actual) return;
    const { producto, elegidos } = actual;
    const nota = $("cfgNota").value.trim();
    const lista = arr => arr && arr.length ? arr.map(m => ui.esc(m.nombre)).join(", ") : "—";

    $("cfgResumen").innerHTML = `
      ${elegidos.tortilla ? `<div><dt>Tortilla</dt><dd>${lista(elegidos.tortilla)}</dd></div>` : ""}
      <div><dt>Guisos</dt><dd>${lista(elegidos.guiso)}</dd></div>
      ${elegidos.extra ? `<div><dt>Extras</dt><dd>${lista(elegidos.extra)}</dd></div>` : ""}
      <div><dt>Nota</dt><dd>${nota ? ui.esc(nota) : "—"}</dd></div>`;

    const { renglones } = armarPrecio(producto, elegidos);
    const lineas = [`<div><span>Precio base</span><span>${ui.dinero(producto.precio_venta)}</span></div>`];

    renglones
      .filter(r => r.precio_delta !== 0)
      .forEach(r => {
        lineas.push(`<div><span>${ui.esc(r.nombre)}</span><span>+${ui.dinero(r.precio_delta)}</span></div>`);
      });

    if (elegidos.guiso.length === 2 && !renglones.some(r => r.nombre === "Combinada")
        && Number(grupo("guiso").precio_combinada) > 0) {
      lineas.push(`<div class="desglose-nota"><span>Pareja sin comisión</span><span>${ui.dinero(0)}</span></div>`);
    }

    $("cfgDesglose").dataset.base = lineas.join("");
    pintarPie();
  }

  function pintarPie() {
    if (!actual) return;
    const { precio } = armarPrecio(actual.producto, actual.elegidos);
    const total = precio * actual.cantidad;

    $("cfgDesglose").innerHTML = $("cfgDesglose").dataset.base + `
      <div class="desglose-unitario"><span>Precio unitario</span><span>${ui.dinero(precio)}</span></div>
      <div><span>Cantidad</span><span>× ${actual.cantidad}</span></div>
      <div class="desglose-unitario"><span>Total</span><span>${ui.dinero(total)}</span></div>`;

    $("cfgCantidad").innerText = actual.cantidad;
    $("cfgMenos").disabled = actual.cantidad <= 1;
    $("cfgMas").disabled = actual.cantidad >= MAX_CANTIDAD;
    $("cfgTotal").innerText = ui.dinero(total);

    const falta = faltante();
    $("cfgAgregar").disabled = Boolean(falta);
    $("cfgAgregar").title = falta;
  }

  function agregar() {
    if (!actual || $("cfgAgregar").disabled) return;

    const falta = faltante();
    if (falta) {
      ui.toast(falta, "aviso");
      return;
    }

    const { producto, elegidos, alAgregar, cantidad } = actual;
    const armada = armar(producto, elegidos, $("cfgNota").value.trim(), cantidad);

    // Se cierra antes de entregar: un segundo Enter ya no encuentra el panel.
    cerrar();
    alAgregar(armada);
  }

  return {
    // Lee el catálogo de modificadores. Devuelve true si cargó; si no, datos.js
    // ya avisó y las gorditas no se pintan.
    async cargar() {
      const data = await datos.catalogoModificadores();
      if (!data) return false;
      catalogo = data;
      return true;
    },

    listo: () => catalogo !== null,
    // Nombre de la tortilla con la que abre (la más barata), para el botón rápido.
    tortillaEstandar: () => (catalogo ? modsDe("tortilla")[0]?.nombre || "" : ""),
    llevaGuisos,
    guisos: () => (catalogo ? guisosOrdenados() : []),
    nombre,
    precioInicial: (producto, guiso) => armarPrecio(producto, eleccionInicial(producto, guiso)).precio,
    abrir,
    estandar,
    armarPrecio,
    eleccionInicial,
    modificador: nombreMod => catalogo.modificadores.find(m => m.nombre === nombreMod)
  };

})();
