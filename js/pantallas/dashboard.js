// Panel principal: indicadores de hoy con datos reales, accesos rápidos,
// órdenes abiertas y cobros por método. Nada se calcula a ojo: si una
// consulta falla, su indicador se queda en "—".

const $ = id => document.getElementById(id);

// Transferencia ya no se acepta en el cobro, pero se conserva aquí para los
// pagos que ya existen con ese método.
const ETIQUETA_METODO = {
  efectivo: { texto: "Efectivo", icono: "dinero" },
  tarjeta: { texto: "Tarjeta", icono: "tarjeta" },
  transferencia: { texto: "Transferencia", icono: "transferencia" }
};

function pintarEncabezado() {
  const nombre = (empleado.nombre || "").split(" ")[0];
  $("saludo").innerText = nombre ? `Hola, ${nombre}` : "Panel";
  $("fechaHoy").innerText = new Date().toLocaleDateString("es-MX", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  });
}

// Las ventas se cuentan por el PAGO, no por la orden (deuda 010). Varios
// cobros parciales de la misma cuenta son UNA orden cobrada.
function pintarCobros(pagos) {
  const total = pagos.reduce((sum, pago) => sum + Number(pago.monto || 0), 0);
  const cuentas = new Set(pagos.map(pago => pago.orden_id));

  $("ventasHoy").innerText = ui.dinero(total);
  $("ordenesHoy").innerText = cuentas.size;

  const porMetodo = {};
  pagos.forEach(p => {
    porMetodo[p.metodo_pago] = (porMetodo[p.metodo_pago] || 0) + Number(p.monto || 0);
  });

  const metodos = Object.keys(porMetodo);

  if (metodos.length === 0) {
    $("cobrosMetodo").innerHTML = ui.vacio("Sin cobros hoy", "Aquí aparecerán al cobrar la primera cuenta.", "dinero");
    return;
  }

  $("cobrosMetodo").innerHTML = `<div class="metodos-lista">${metodos.map(m => {
    const info = ETIQUETA_METODO[m] || { texto: m, icono: "dinero" };
    const pct = total > 0 ? Math.round((porMetodo[m] / total) * 100) : 0;
    return `
      <div class="metodo-fila">
        ${ui.icono(info.icono)}
        <span>${ui.esc(info.texto)} <span class="texto-tenue texto-sm">· ${pct}%</span></span>
        <strong class="importe">${ui.dinero(porMetodo[m])}</strong>
        <div class="metodo-barra" aria-hidden="true"><span style="width:${pct}%"></span></div>
      </div>`;
  }).join("")}</div>`;
}

function pintarAbiertas(abiertas, totalMesas) {
  // "Mesas ocupadas" = mesas que ahora tienen cuenta abierta, no las dadas de alta.
  const mesasConCuenta = new Set(abiertas.filter(o => o.tipo === "local" && o.mesa_id).map(o => o.mesa_id));
  $("mesasActivas").innerText = totalMesas ? `${mesasConCuenta.size} / ${totalMesas}` : mesasConCuenta.size;
  if (totalMesas) $("mesasNota").innerText = `${totalMesas - mesasConCuenta.size} libres ahora`;

  const porPreparar = abiertas.filter(o => o.estado_preparacion === "pendiente" || o.estado_preparacion === "en_produccion");
  $("porPreparar").innerText = porPreparar.length;

  if (abiertas.length === 0) {
    $("ordenesAbiertas").innerHTML = ui.vacio("No hay órdenes abiertas", "Las nuevas órdenes aparecerán aquí.", "orden");
    return;
  }

  const filas = abiertas.slice(0, 8).map(o => {
    const est = modeloOrden.estado(o.estado_preparacion, o.tipo);
    return `
      <tr>
        <td><span class="pedido-folio">#${ui.folio(o)}</span></td>
        <td>${ui.esc(modeloOrden.origen(o))}</td>
        <td>${ui.esc(modeloOrden.cliente(o) || "Sin nombre")}</td>
        <td><span class="insignia ${est.tono ? `insignia-${est.tono}` : ""}">${ui.esc(est.texto)}</span></td>
        <td class="num texto-tenue">${ui.hora(o.created_at)}</td>
      </tr>`;
  }).join("");

  $("ordenesAbiertas").innerHTML = `
    <div class="tabla-contenedor">
      <table class="tabla">
        <thead><tr><th>Folio</th><th>Origen</th><th>Cliente</th><th>Preparación</th><th class="num">Hora</th></tr></thead>
        <tbody>${filas}</tbody>
      </table>
    </div>
    ${abiertas.length > 8 ? `<p class="panel-pie texto-sm texto-tenue">Y ${abiertas.length - 8} más en Pedidos.</p>` : ""}`;
}

// Sin caja abierta no se puede cobrar (plan 016): se avisa arriba de todo.
function pintarCaja(caja) {
  const aviso = $("avisoCaja");
  aviso.classList.toggle("oculto", caja !== null);
  if (caja !== null) return;

  aviso.innerHTML = `${ui.icono("alerta", "icono-sm")}<span>La caja está cerrada: para cobrar, primero <a href="caja.html">ábrela con el fondo inicial</a>.</span>`;
}

async function cargarDashboard() {
  const hoy = new Date();
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).toISOString();

  const [pagos, abiertas, mesas, caja] = await Promise.all([
    datos.pagosDesde(inicio),
    datos.ordenesAbiertasResumen(),
    datos.mesasActivas(),
    datos.cajaAbierta()
  ]);

  pintarCaja(caja);

  if (pagos) {
    pintarCobros(pagos);
  } else {
    $("cobrosMetodo").innerHTML = ui.vacio("No se pudieron cargar los cobros", "", "alerta");
  }

  if (abiertas) {
    pintarAbiertas(abiertas, mesas ? mesas.length : 0);
  } else {
    $("ordenesAbiertas").innerHTML = ui.vacio("No se pudieron cargar las órdenes", "", "alerta");
  }
}

pintarEncabezado();
cargarDashboard();
