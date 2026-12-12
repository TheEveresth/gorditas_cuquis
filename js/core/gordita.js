// ============================================================
// GORDITA: precio y panel de captura (plan 013)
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
// Depende de `datos` (datos.js): se carga despues de el y antes de la pantalla.
// No guarda nada: le entrega la gordita armada a quien abrio el panel, y la
// pantalla decide si va al carrito (tomar-orden) o directo a la cuenta (pos).
//
// Uso:
//   await gorditas.cargar();                       // una vez, al iniciar
//   if (gorditas.llevaGuisos(producto))
//     gorditas.pintarBotones(contenedor, producto, alAgregar, puedeAbrir);
//
// `alAgregar(g)` recibe:
//   { producto_id, nombre, detalle, clave, modificadores, notas, precio_unitario }
// `modificadores` es lo que va a orden_item_modificadores, con el precio_delta
// QUE SE COBRO: precio_unitario = precio_venta + suma de los precio_delta.

const gorditas = (() => {

  // { grupos, modificadores, excepciones }. Mientras sea null no se pinta
  // ninguna gordita: no se cobra a ciegas.
  let catalogo = null;

  // Lo que se esta capturando: { producto, elegidos: { <grupo>: [mod] }, alAgregar }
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
  // PANEL
  // --------------------------------------------------------------

  const $ = id => document.getElementById(id);

  // El marcado vive aqui y no en cada .html: se monta la primera vez que se abre.
  function montarPanel() {
    if ($("modalGordita")) return;

    document.body.insertAdjacentHTML("beforeend", `
      <div id="modalGordita" class="modal-overlay oculto">
        <div class="modal-card gordita-card">
          <h2 id="gorditaTitulo">Gordita</h2>

          <div id="gorditaTortillasBloque" class="gordita-bloque">
            <label>Tortilla</label>
            <div id="gorditaTortillas" class="gordita-opciones"></div>
          </div>

          <label>Guisos</label>
          <div id="gorditaGuisos" class="gordita-opciones"></div>
          <button id="btnCombinar" class="btn-small">+ Combinar</button>
          <div id="gorditaCombinar" class="gordita-opciones gordita-combinar oculto"></div>

          <div id="gorditaExtrasBloque" class="gordita-bloque">
            <label>Extras</label>
            <div id="gorditaExtras" class="gordita-opciones"></div>
          </div>

          <label>Nota para cocina</label>
          <input type="text" id="gorditaNota" class="input-full" placeholder="Ej. rajas solas, bien dorada">

          <div id="gorditaDesglose" class="gordita-desglose"></div>

          <div class="acciones gordita-acciones">
            <button id="gorditaCancelar" class="btn-secondary">Cancelar</button>
            <button id="gorditaAgregar" class="btn-success">Agregar</button>
          </div>
        </div>
      </div>
    `);

    $("btnCombinar").addEventListener("click", () => $("gorditaCombinar").classList.toggle("oculto"));
    $("gorditaCancelar").addEventListener("click", cerrar);
    $("gorditaAgregar").addEventListener("click", agregar);
  }

  function abrir(producto, guiso, alAgregar) {
    montarPanel();

    actual = { producto, elegidos: eleccionInicial(producto, guiso), alAgregar };

    $("gorditaNota").value = "";
    $("gorditaCombinar").classList.add("oculto");
    pintar();
    $("modalGordita").classList.remove("oculto");
  }

  function cerrar() {
    actual = null;
    $("modalGordita").classList.add("oculto");
  }

  // Tocar un modificador: en un grupo de uno lo reemplaza; en los demas lo pone
  // o lo quita, respetando minimo y maximo del grupo.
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
      }
    } else if (g.maximo === null || sel.length < g.maximo) {
      sel.push(mod);
    }

    if (clave === "guiso") {
      $("gorditaCombinar").classList.add("oculto");
    }

    pintar();
  }

  function boton(clave, mod, elegido, texto) {
    const btn = document.createElement("button");
    btn.classList.add("btn-small");
    if (elegido) btn.classList.add("elegido");
    btn.innerText = texto;
    btn.addEventListener("click", () => elegir(clave, mod.id));
    return btn;
  }

  function textoConPrecio(mod) {
    const delta = Number(mod.precio_delta);
    return delta > 0 ? `${mod.nombre} +$${delta.toFixed(0)}` : mod.nombre;
  }

  // Pinta un grupo opcional (tortilla, extras): si el producto no lo lleva, se oculta.
  function pintarGrupo(clave, bloqueId, contId) {
    const elegidos = actual.elegidos[clave];
    const mods = modsDe(clave);
    const cont = $(contId);
    cont.innerHTML = "";

    if (!elegidos || mods.length === 0) {
      $(bloqueId).classList.add("oculto");
      return;
    }

    $(bloqueId).classList.remove("oculto");
    mods.forEach(mod => {
      const elegido = elegidos.some(m => m.id === mod.id);
      cont.appendChild(boton(clave, mod, elegido, textoConPrecio(mod)));
    });
  }

  function pintar() {
    const { producto, elegidos } = actual;
    const guisos = elegidos.guiso;
    const grupoGuiso = grupo("guiso");

    $("gorditaTitulo").innerText = nombre(producto, guisos);

    pintarGrupo("tortilla", "gorditaTortillasBloque", "gorditaTortillas");

    // Guisos elegidos: se quitan tocandolos, menos el ultimo.
    const contGuisos = $("gorditaGuisos");
    contGuisos.innerHTML = "";
    guisos.forEach(mod => {
      const texto = guisos.length > grupoGuiso.minimo ? `${mod.nombre} ✕` : mod.nombre;
      contGuisos.appendChild(boton("guiso", mod, true, texto));
    });

    // Combinar: los guisos que faltan, hasta el maximo del grupo.
    const lleno = grupoGuiso.maximo !== null && guisos.length >= grupoGuiso.maximo;
    $("btnCombinar").disabled = lleno;
    $("btnCombinar").innerText = lleno ? `Máximo ${grupoGuiso.maximo} guisos` : "+ Combinar";

    const contCombinar = $("gorditaCombinar");
    contCombinar.innerHTML = "";
    guisosOrdenados()
      .filter(mod => !guisos.some(g => g.id === mod.id))
      .forEach(mod => contCombinar.appendChild(boton("guiso", mod, false, mod.nombre)));

    pintarGrupo("extra", "gorditaExtrasBloque", "gorditaExtras");

    pintarDesglose();
  }

  function pintarDesglose() {
    const { producto, elegidos } = actual;
    const { precio, renglones } = armarPrecio(producto, elegidos);

    const lineas = [
      `<div><span>${producto.nombre}</span><span>$${Number(producto.precio_venta).toFixed(2)}</span></div>`
    ];

    renglones
      .filter(r => r.precio_delta !== 0)
      .forEach(r => {
        lineas.push(`<div><span>${r.nombre}</span><span>+$${r.precio_delta.toFixed(2)}</span></div>`);
      });

    if (elegidos.guiso.length === 2 && !renglones.some(r => r.nombre === "Combinada")
        && Number(grupo("guiso").precio_combinada) > 0) {
      lineas.push(`<div><span>Pareja sin comisión</span><span>$0.00</span></div>`);
    }

    lineas.push(`<div class="gordita-total"><span>Total</span><span>$${precio.toFixed(2)}</span></div>`);

    $("gorditaDesglose").innerHTML = lineas.join("");
  }

  function agregar() {
    if (!actual) return;

    const { producto, elegidos, alAgregar } = actual;

    for (const clave of Object.keys(elegidos)) {
      const g = grupo(clave);
      if (g && elegidos[clave].length < g.minimo) {
        alert(`Elige ${g.nombre.toLowerCase()}`);
        return;
      }
    }

    const { precio, renglones } = armarPrecio(producto, elegidos);
    const nota = $("gorditaNota").value.trim();

    const armada = {
      producto_id: producto.id,
      nombre: nombre(producto, elegidos.guiso),
      detalle: detalle(renglones, nota),
      // Dos gorditas con la misma clave son la misma: sirve para juntarlas.
      clave: JSON.stringify([renglones.map(r => [r.modificador_id, r.nombre, r.precio_delta]), nota]),
      modificadores: renglones,
      notas: nota || null,
      precio_unitario: precio
    };

    cerrar();
    alAgregar(armada);
  }

  // Un boton por guiso, con su precio. `puedeAbrir()` es opcional: si devuelve
  // false, no se abre el panel (por ejemplo, sin paquete activo).
  function pintarBotones(contenedor, producto, alAgregar, puedeAbrir) {
    if (!catalogo) return;

    guisosOrdenados().forEach(guiso => {
      const { precio } = armarPrecio(producto, eleccionInicial(producto, guiso));

      const btn = document.createElement("button");
      btn.classList.add("producto-btn");

      const titulo = document.createElement("strong");
      titulo.innerText = nombre(producto, [guiso]);

      const importe = document.createElement("span");
      importe.innerText = `$${precio.toFixed(2)}`;

      btn.append(titulo, importe);
      btn.addEventListener("click", () => {
        if (puedeAbrir && !puedeAbrir()) return;
        abrir(producto, guiso, alAgregar);
      });

      contenedor.appendChild(btn);
    });
  }

  return {
    // Lee el catalogo de modificadores. Devuelve true si cargo; si no, datos.js
    // ya aviso y las gorditas no se pintan.
    async cargar() {
      const data = await datos.catalogoModificadores();
      if (!data) return false;
      catalogo = data;
      return true;
    },

    llevaGuisos,
    pintarBotones,
    armarPrecio,
    eleccionInicial,
    modificador: nombreMod => catalogo.modificadores.find(m => m.nombre === nombreMod)
  };

})();
