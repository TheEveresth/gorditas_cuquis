// Caja (plan 016): abrir con el fondo inicial, registrar entradas y retiros de
// efectivo, y hacer el corte. Sin caja abierta no se puede cobrar.
//
// Lo que esta pantalla suma (efectivo, tarjeta, movimientos) es solo para
// mostrar. Los importes del corte que se guardan los calcula la base en
// `cerrar_caja`, y el corte impreso sale de lo que ella devuelve.
//
// El corte se cuenta "a ciegas": mientras la caja está abierta no se muestra
// cuánto debería haber; el esperado y la diferencia aparecen al cerrar.
//
// Los nombres de quien abrió y cerró salen de `datos.nombresEmpleados()`.

const $ = id => document.getElementById(id);

let caja = null;

// Plan 018: abrir y cortar piden "Abrir caja y hacer el corte"; entrada y
// retiro, "Entradas y retiros". Sin ellos se ve la caja sin los botones. Es
// solo de pantalla: las RPC de caja todavía no reciben el token (spec 018).
const puedeCorte = tienePermiso("caja_corte");
document.querySelectorAll("[data-permiso]").forEach(b => b.classList.toggle("oculto", !tienePermiso(b.dataset.permiso)));
document.querySelector(".caja-botones").classList.toggle("oculto", !document.querySelector(".caja-botones > :not(.oculto)"));
$("formApertura").classList.toggle("oculto", !puedeCorte);
$("aperturaSinPermiso").classList.toggle("oculto", puedeCorte);
let resumen = { efectivo: 0, tarjeta: 0, entradas: 0, retiros: 0, movimientos: [], cobros: 0 };
let tipoMovimiento = "retiro";

const dinero = n => `$${Number(n || 0).toFixed(2)}`;
const f = comandas.formato;

// Nombres del personal (datos.nombresEmpleados), una vez por pantalla.
let nombres = new Map();

function nombreDe(empleadoId) {
  if (!empleadoId) return "";
  return nombres.get(empleadoId) || (empleadoId === empleado.id ? empleado.nombre : "");
}

// "12 dic, 02:08 p.m." y, abajo, quién.
function cuandoYQuien(valor, empleadoId) {
  const quien = nombreDe(empleadoId);
  return `${fechaHora(valor)}${quien ? `<br><span class="texto-sm texto-tenue">${ui.esc(quien)}</span>` : ""}`;
}

function fechaHora(valor) {
  return new Date(valor).toLocaleString("es-MX", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"
  });
}

function mostrarError(id, texto) {
  const el = $(id);
  el.innerHTML = texto ? `${ui.icono("alerta", "icono-sm")}<span>${ui.esc(texto)}</span>` : "";
  el.classList.toggle("oculto", !texto);
}

// Monto con a lo más dos decimales; null si no es un número válido.
function leerMonto(input, { permitirCero = false } = {}) {
  const texto = input.value.trim();
  if (texto === "") return null;
  const valor = Number(texto);
  if (!Number.isFinite(valor) || valor < 0 || (!permitirCero && valor === 0)) return null;
  return Math.round(valor * 100) / 100;
}

// ---------- carga ----------

async function cargar() {
  const [abierta, lista] = await Promise.all([datos.cajaAbierta(), datos.nombresEmpleados()]);
  if (lista.size > 0) nombres = lista;
  $("cargandoCaja").classList.add("oculto");

  if (abierta === undefined) {
    $("cargandoCaja").classList.remove("oculto");
    $("cargandoCaja").innerHTML = ui.vacio("No se pudo leer la caja", "Revisa la conexión y recarga la página.", "alerta");
    return;
  }

  caja = abierta;
  $("cajaCerrada").classList.toggle("oculto", Boolean(caja));
  $("cajaAbierta").classList.toggle("oculto", !caja);

  if (caja) {
    await cargarMovimientos();
  } else {
    $("resumenCaja").innerText = puedeCorte ? "Abre la caja para empezar a cobrar" : "Caja cerrada: todavía no se puede cobrar";
    if (puedeCorte) $("fondoInicial").focus();
  }

  await cargarCortes();
}

async function cargarMovimientos() {
  const datosCaja = await datos.movimientosDeCaja(caja.id);
  if (!datosCaja) return;

  const { pagos, movimientos } = datosCaja;
  const suma = (lista, filtro) => lista.filter(filtro).reduce((s, x) => s + Number(x.monto || 0), 0);

  resumen = {
    efectivo: suma(pagos, p => p.metodo_pago === "efectivo"),
    tarjeta: suma(pagos, p => p.metodo_pago !== "efectivo"),
    entradas: suma(movimientos, m => m.tipo === "entrada"),
    retiros: suma(movimientos, m => m.tipo === "retiro"),
    cobros: pagos.length,
    movimientos
  };

  pintarCajaAbierta();
}

function pintarCajaAbierta() {
  const quien = nombreDe(caja.abierto_por);
  $("resumenCaja").innerText = `Corte #${caja.folio} en curso`;
  $("cajaDesde").innerText = `Abierta ${fechaHora(caja.abierto_at)}${quien ? ` por ${quien}` : ""}`;

  $("mFondo").innerText = ui.dinero(caja.fondo_inicial);
  $("mEfectivo").innerText = ui.dinero(resumen.efectivo);
  $("mEfectivoNota").innerText = `${resumen.cobros} pago${resumen.cobros === 1 ? "" : "s"} en este corte`;
  $("mTarjeta").innerText = ui.dinero(resumen.tarjeta);
  const neto = resumen.entradas - resumen.retiros;
  $("mMovimientos").innerText = `${neto < 0 ? "−" : ""}${ui.dinero(Math.abs(neto))}`;
  $("mMovimientosNota").innerText = `Entradas ${ui.dinero(resumen.entradas)} · retiros ${ui.dinero(resumen.retiros)}`;

  if (resumen.movimientos.length === 0) {
    $("listaMovimientos").innerHTML = ui.vacio("Sin entradas ni retiros", "Aquí aparece el efectivo que entra o sale de la caja sin ser venta.", "dinero");
    return;
  }

  $("listaMovimientos").innerHTML = `
    <div class="tabla-contenedor">
      <table class="tabla">
        <thead><tr><th>Hora</th><th>Tipo</th><th>Motivo</th><th class="num">Monto</th></tr></thead>
        <tbody>${resumen.movimientos.map(m => `
          <tr>
            <td>${ui.hora(m.created_at)}</td>
            <td><span class="insignia ${m.tipo === "entrada" ? "insignia-exito" : "insignia-peligro"}">${m.tipo === "entrada" ? "Entrada" : "Retiro"}</span></td>
            <td>${ui.esc(m.motivo)}</td>
            <td class="num importe">${m.tipo === "entrada" ? "" : "−"}${ui.dinero(m.monto)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

async function cargarCortes() {
  const cortes = await datos.cortesCerrados();
  if (!cortes) return;

  $("seccionCortes").classList.toggle("oculto", cortes.length === 0);
  if (cortes.length === 0) return;

  $("listaCortes").innerHTML = `
    <div class="tabla-contenedor">
      <table class="tabla">
        <thead><tr><th>Corte</th><th>Abierto</th><th>Cerrado</th><th class="num">Debía haber</th><th class="num">Contado</th><th class="num">Diferencia</th><th class="acciones-celda"><span class="sr-only">Acciones</span></th></tr></thead>
        <tbody>${cortes.map(c => `
          <tr>
            <td><strong>#${ui.esc(c.folio)}</strong></td>
            <td>${cuandoYQuien(c.abierto_at, c.abierto_por)}</td>
            <td>${cuandoYQuien(c.cerrado_at, c.cerrado_por)}</td>
            <td class="num importe">${ui.dinero(c.efectivo_esperado)}</td>
            <td class="num importe">${ui.dinero(c.efectivo_contado)}</td>
            <td class="num">${insigniaDiferencia(c.diferencia)}</td>
            <td class="acciones-celda">
              <button type="button" class="btn btn-fantasma btn-sm" data-corte="${c.id}">${ui.icono("imprimir", "icono-sm")}<span>Ver</span></button>
            </td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>`;

  $("listaCortes").querySelectorAll("[data-corte]").forEach(btn => {
    btn.addEventListener("click", () => {
      const corte = cortes.find(c => c.id === btn.dataset.corte);
      if (corte) ui.ocupado(btn, () => verCorte(corte));
    });
  });
}

function textoDiferencia(diferencia) {
  const d = Number(diferencia || 0);
  if (d === 0) return "Cuadra";
  return d > 0 ? `Sobran ${ui.dinero(d)}` : `Faltan ${ui.dinero(-d)}`;
}

function insigniaDiferencia(diferencia) {
  const d = Number(diferencia || 0);
  const tono = d === 0 ? "insignia-exito" : d > 0 ? "insignia-aviso" : "insignia-peligro";
  return `<span class="insignia ${tono}">${ui.esc(textoDiferencia(d))}</span>`;
}

// ---------- abrir ----------

$("formApertura").addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnAbrir"), abrir);
});

async function abrir() {
  const fondo = leerMonto($("fondoInicial"), { permitirCero: true });

  if (fondo === null) {
    $("fondoInicial").setAttribute("aria-invalid", "true");
    $("fondoInicial").focus();
    mostrarError("aperturaError", "Anota el fondo inicial; puede ser $0.00.");
    return;
  }

  $("fondoInicial").removeAttribute("aria-invalid");
  mostrarError("aperturaError", "");

  const abierta = await datos.abrirCaja(empleado.token, fondo);
  if (!abierta) return;

  ui.toast(`Caja abierta con ${ui.dinero(fondo)} · corte #${abierta.folio}`, "exito");
  $("fondoInicial").value = "";
  await cargar();
}

// ---------- entradas y retiros ----------

const fondoMov = $("modalMovimiento");
let cerrarMov = null;

fondoMov.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarMov && cerrarMov()));

document.querySelectorAll("[data-movimiento]").forEach(btn => {
  btn.addEventListener("click", () => abrirMovimiento(btn.dataset.movimiento));
});

function abrirMovimiento(tipo) {
  tipoMovimiento = tipo;
  const entrada = tipo === "entrada";

  $("movTitulo").innerText = entrada ? "Entrada de efectivo" : "Retiro de efectivo";
  $("movAyuda").innerText = entrada
    ? "Dinero que entra a la caja sin ser venta (por ejemplo, cambio que se trae)."
    : "Dinero que sale de la caja (por ejemplo, el pago a un proveedor).";
  $("movMotivo").placeholder = entrada ? "Ej. Cambio para la caja" : "Ej. Pago de gas";
  $("movMonto").value = "";
  $("movMotivo").value = "";
  $("movMonto").removeAttribute("aria-invalid");
  $("movMotivo").removeAttribute("aria-invalid");
  mostrarError("movError", "");

  cerrarMov = ui.abrirModal(fondoMov, { foco: "#movMonto" });
}

fondoMov.querySelector("form").addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnGuardarMov"), guardarMovimiento);
});

async function guardarMovimiento() {
  const monto = leerMonto($("movMonto"));
  const motivo = $("movMotivo").value.replace(/\s+/g, " ").trim();

  if (monto === null) {
    $("movMonto").setAttribute("aria-invalid", "true");
    $("movMonto").focus();
    mostrarError("movError", "Anota un monto mayor a cero.");
    return;
  }

  if (!motivo) {
    $("movMotivo").setAttribute("aria-invalid", "true");
    $("movMotivo").focus();
    mostrarError("movError", "Escribe el motivo.");
    return;
  }

  const hecho = await datos.registrarMovimientoCaja(empleado.token, tipoMovimiento, monto, motivo);
  if (!hecho) return;

  cerrarMov();
  ui.toast(`${tipoMovimiento === "entrada" ? "Entrada" : "Retiro"} de ${ui.dinero(monto)} registrado`, "exito");
  await cargarMovimientos();
}

// ---------- corte ----------

const fondoCorte = $("modalCorte");
let cerrarCorteModal = null;

fondoCorte.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarCorteModal && cerrarCorteModal()));

$("btnCorte").addEventListener("click", () => ui.ocupado($("btnCorte"), abrirCorte));

async function abrirCorte() {
  $("corteContado").value = "";
  $("corteNotas").value = "";
  $("corteContado").removeAttribute("aria-invalid");
  mostrarError("corteError", "");

  // Lo que se cobre de esas cuentas después del corte cae en la caja siguiente.
  const abiertas = await datos.ordenesAbiertasResumen();
  const aviso = $("corteAbiertas");
  if (abiertas && abiertas.length > 0) {
    aviso.innerHTML = `${ui.icono("alerta", "icono-sm")}<span>Hay ${abiertas.length} cuenta${abiertas.length === 1 ? "" : "s"} abierta${abiertas.length === 1 ? "" : "s"}. Lo que se cobre después del corte entra en la siguiente caja.</span>`;
    aviso.classList.remove("oculto");
  } else {
    aviso.classList.add("oculto");
  }

  cerrarCorteModal = ui.abrirModal(fondoCorte, { foco: "#corteContado" });
}

fondoCorte.querySelector("form").addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnCerrarCaja"), hacerCorte);
});

async function hacerCorte() {
  const contado = leerMonto($("corteContado"), { permitirCero: true });

  if (contado === null) {
    $("corteContado").setAttribute("aria-invalid", "true");
    $("corteContado").focus();
    mostrarError("corteError", "Anota el efectivo contado; puede ser $0.00.");
    return;
  }

  const notas = $("corteNotas").value.trim();
  const corteAbierto = caja;

  const resultado = await datos.cerrarCaja(empleado.token, contado, notas);
  if (!resultado) return;

  cerrarCorteModal();

  // El corte que se muestra e imprime sale de lo que calculó la base.
  const corte = {
    ...corteAbierto,
    ...resultado,
    estado: "cerrado",
    cerrado_por: resultado.cerrado_por || empleado.id,
    cerrado_at: new Date().toISOString(),
    notas: notas || null
  };

  await verCorte(corte, { recienCerrado: true, movimientos: resumen.movimientos });
  await cargar();
}

// ---------- vista e impresión del corte ----------

function textoCorte(c, movimientos) {
  const L = [];
  const abrio = nombreDe(c.abierto_por);
  const cerro = nombreDe(c.cerrado_por);
  const ventas = Number(c.ventas_efectivo || 0) + Number(c.ventas_tarjeta || 0);
  const d = Number(c.diferencia || 0);

  L.push(f.centrar("GORDITAS CUQUIS"));
  L.push(f.centrar("CORTE DE CAJA"));
  L.push(f.raya());
  L.push(`CORTE #${c.folio}`);
  L.push(`Abrió:  ${f.fecha(c.abierto_at)}`);
  if (abrio) L.push(...f.envolver(abrio, 8));
  L.push(`Cerró:  ${f.fecha(c.cerrado_at)}`);
  if (cerro) L.push(...f.envolver(cerro, 8));
  L.push(f.raya());
  L.push(f.dosColumnas("Fondo inicial", dinero(c.fondo_inicial)));
  L.push(f.dosColumnas("Ventas en efectivo", dinero(c.ventas_efectivo)));
  L.push(f.dosColumnas("Entradas", dinero(c.entradas)));
  L.push(f.dosColumnas("Retiros", `${Number(c.retiros) > 0 ? "-" : ""}${dinero(c.retiros)}`));
  L.push(f.raya());
  L.push(f.dosColumnas("DEBE HABER", dinero(c.efectivo_esperado)));
  L.push(f.dosColumnas("CONTADO", dinero(c.efectivo_contado)));
  L.push(f.dosColumnas(d === 0 ? "CUADRA" : d > 0 ? "SOBRANTE" : "FALTANTE", dinero(Math.abs(d))));
  L.push(f.raya());
  L.push("VENTAS DEL CORTE");
  L.push(f.dosColumnas("Ventas en efectivo", dinero(c.ventas_efectivo)));
  L.push(f.dosColumnas("Ventas con tarjeta", dinero(c.ventas_tarjeta)));
  L.push(f.dosColumnas("TOTAL VENTAS", dinero(ventas)));

  if (movimientos && movimientos.length > 0) {
    L.push(f.raya());
    L.push("ENTRADAS Y RETIROS");
    movimientos.forEach(m => {
      L.push(f.dosColumnas(`${m.tipo === "entrada" ? "+" : "-"} ${ui.hora(m.created_at)}`, dinero(m.monto)));
      L.push(...f.envolver(m.motivo, 2));
    });
  }

  if (c.notas) {
    L.push(f.raya());
    L.push(...f.envolver(`Notas: ${c.notas}`, 0));
  }

  L.push(f.raya());
  L.push(`Impreso: ${f.fecha()}`);
  L.push("");
  L.push("");

  return L.join("\n");
}

async function verCorte(corte, { recienCerrado = false, movimientos = null } = {}) {
  let lista = movimientos;
  if (!lista) {
    const datosCaja = await datos.movimientosDeCaja(corte.id);
    lista = datosCaja ? datosCaja.movimientos : [];
  }

  const contenido = textoCorte(corte, lista);

  const imprimir = await ui.dialogo({
    titulo: recienCerrado ? `Caja cerrada · corte #${corte.folio}` : `Corte #${corte.folio}`,
    mensaje: recienCerrado ? textoDiferencia(corte.diferencia) : "",
    html: `<pre class="comanda-vista">${ui.esc(contenido)}</pre>`,
    tono: Number(corte.diferencia || 0) === 0 ? "exito" : "aviso",
    nombreIcono: "orden",
    acciones: [
      { texto: recienCerrado ? "Continuar sin imprimir" : "Cerrar", valor: false, clase: "btn-secundario" },
      { texto: "Imprimir corte", valor: true, clase: "btn-primario", icono: "imprimir" }
    ]
  });

  if (!imprimir) return;

  try {
    await comandas.enviar(contenido, { titulo: `Corte ${corte.folio}` });
  } catch (error) {
    console.error("Error al imprimir el corte", error);
    await ui.alerta("No se pudo abrir la impresión del corte. El corte sí quedó guardado.", {
      titulo: "Error de impresión", tono: "peligro"
    });
  }
}

cargar();
