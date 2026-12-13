// ============================================================
// CAPA DE DATOS
// ============================================================
// Todas las consultas a la base viven aqui. Una pantalla NO escribe
// `db.from(...)` ni `db.rpc(...)`: llama a `datos.<operacion>()`.
//
// Para que sirve:
//   - los nombres de tablas y columnas estan en un solo archivo, asi que un
//     cambio de esquema se arregla aqui y no en ocho pantallas;
//   - cada pantalla queda con la mitad de codigo, porque el manejo del error
//     ya esta hecho;
//   - se ve de un vistazo todo lo que el navegador puede pedirle a la base.
//
// CONTRATO (igual en todas las funciones):
//   - lecturas y altas  -> devuelven el dato, o `null` si fallo;
//   - cambios y borrados -> devuelven `true` o `false`;
//   - si fallo, esta capa YA le aviso al usuario y lo registro en la consola.
//     La pantalla solo tiene que cortar:  if (!x) return;
//   - el `mensaje` es opcional y sirve para que el aviso diga lo que esa
//     pantalla espera ("Error al abrir cuenta" vs "Error al cargar la orden").
//
// Esto no es seguridad: quien quiera puede llamar a la base por su cuenta con
// la llave publica. Lo que se puede hacer o no lo deciden las politicas RLS,
// los GRANT y las RPC de la base. Ver .claude/skills/supabase-cuquis.

// El aviso sale como notificación de ui.js; si ui.js no cargó, como alert.
function avisarError(mensaje, error) {
  console.error(mensaje, error);

  if (typeof ui !== "undefined") {
    ui.toast(mensaje, "error");
  } else {
    alert(mensaje);
  }
}

const datos = {

  // ----------------------------------------------------------
  // SESION
  // ----------------------------------------------------------

  // Devuelve el empleado si la contrasena es correcta, `null` si no coincide,
  // o `undefined` si la base no respondio (en ese caso ya se aviso).
  // La contrasena se verifica con bcrypt DENTRO de la base: la tabla
  // `empleados` no es legible desde el navegador. Ademas del empleado trae
  // `rol` y el `token` de la sesion, que las RPC admin_* revisan (plan 017).
  async login(numero, password) {
    const { data, error } = await db.rpc("iniciar_sesion", {
      p_numero: numero,
      p_password: password
    });

    if (error) {
      avisarError("Error al conectar con la base de datos", error);
      return undefined;
    }

    const empleado = Array.isArray(data) ? data[0] : data;
    return empleado || null;
  },

  // Invalida el token en la base. Sin aviso al usuario: quien sale no tiene
  // nada que hacer con el error, y la sesion vence sola a las 16 horas.
  async cerrarSesion(token) {
    const { error } = await db.rpc("cerrar_sesion", { p_token: token });

    if (error) {
      console.error("No se pudo cerrar la sesión en la base", error);
      return false;
    }

    return true;
  },

  // ----------------------------------------------------------
  // CATALOGO
  // ----------------------------------------------------------

  async categoriasActivas() {
    const { data, error } = await db
      .from("categorias")
      .select("*")
      .eq("activa", true)
      .order("nombre", { ascending: true });

    if (error) {
      avisarError("Error al cargar categorías", error);
      return null;
    }

    return data;
  },

  async productosActivos() {
    const { data, error } = await db
      .from("productos")
      .select("*")
      .eq("activo", true)
      .order("nombre", { ascending: true });

    if (error) {
      avisarError("Error al cargar productos", error);
      return null;
    }

    return data;
  },

  // Grupos, modificadores activos y parejas sin comision, para armar el precio
  // de la gordita en la captura. Devuelve { grupos, modificadores, excepciones }.
  async catalogoModificadores() {
    const [grupos, modificadores, excepciones] = await Promise.all([
      db.from("modificador_grupos").select("*").order("orden", { ascending: true }),
      db.from("modificadores").select("*").eq("activo", true)
        .order("precio_delta", { ascending: true })
        .order("nombre", { ascending: true }),
      db.from("modificador_excepciones").select("modificador_id, con_modificador_id")
    ]);

    const error = grupos.error || modificadores.error || excepciones.error;

    if (error) {
      avisarError("Error al cargar los guisos", error);
      return null;
    }

    return {
      grupos: grupos.data,
      modificadores: modificadores.data,
      excepciones: excepciones.data
    };
  },

  async mesasActivas() {
    const { data, error } = await db
      .from("mesas")
      .select("*")
      .eq("activa", true)
      .order("numero", { ascending: true });

    if (error) {
      avisarError("Error al cargar mesas", error);
      return null;
    }

    return data;
  },

  // Las mesas con sus ordenes, para pintar el total de cada una.
  async mesasActivasConOrdenes() {
    const { data, error } = await db
      .from("mesas")
      .select(`
        *,
        ordenes (
          id,
          total,
          estado
        )
      `)
      .eq("activa", true)
      .order("numero", { ascending: true });

    if (error) {
      avisarError("Error al cargar mesas", error);
      return null;
    }

    return data;
  },

  async mesaPorId(mesaId, mensaje = "Error al seleccionar mesa") {
    const { data, error } = await db
      .from("mesas")
      .select("*")
      .eq("id", mesaId)
      .single();

    if (error) {
      avisarError(mensaje, error);
      return null;
    }

    return data;
  },

  // ----------------------------------------------------------
  // ORDENES
  // ----------------------------------------------------------

  async ordenPorId(ordenId, mensaje = "Error al cargar la orden") {
    const { data, error } = await db
      .from("ordenes")
      .select("*")
      .eq("id", ordenId)
      .single();

    if (error) {
      avisarError(mensaje, error);
      return null;
    }

    return data;
  },

  // Cuentas abiertas de una mesa, con lo necesario para sumar su total.
  async cuentasAbiertasDeMesa(mesaId) {
    const { data, error } = await db
      .from("ordenes")
      .select(`
        *,
        orden_items (
          cantidad,
          precio_unitario,
          pagado
        )
      `)
      .eq("mesa_id", mesaId)
      .eq("estado", "abierta")
      .order("created_at", { ascending: true });

    if (error) {
      avisarError("Error al cargar cuentas", error);
      return null;
    }

    return data;
  },

  // Cola de la cocina: TODAS las ordenes abiertas, de mesa y para llevar, en
  // orden de llegada. Trae `mesas` para que la tarjeta pueda decir "Mesa 3".
  async ordenesAbiertasDeCocina() {
    const { data, error } = await db
      .from("ordenes")
      .select(`
        *,
        mesas (
          numero,
          nombre
        ),
        orden_items (
          cantidad,
          precio_unitario,
          pagado,
          nombre_personalizado,
          notas,
          productos (
            nombre
          ),
          orden_item_modificadores (
            nombre,
            precio_delta,
            modificadores ( grupo, clave )
          )
        )
      `)
      .eq("estado", "abierta")
      .order("created_at", { ascending: true });

    if (error) {
      avisarError("Error al cargar la cola de cocina", error);
      return null;
    }

    return data;
  },

  // Para el dashboard: los cobros desde una fecha (ISO). Las ventas se cuentan
  // por el PAGO, no por la orden: una cuenta que se abre un dia y se cobra al
  // siguiente se contaba antes en ninguno de los dos
  // (.docs/003_deuda/010_VentasDelDiaPorFechaDeAlta.md).
  // `orden_id` viene para poder contar cuantas cuentas distintas se cobraron.
  // Ojo con los reportes historicos: los pagos anteriores al 2026-11-14 traen
  // el monto inflado (deuda 006).
  async pagosDesde(desde) {
    const { data, error } = await db
      .from("pagos_venta")
      .select("monto, orden_id, metodo_pago, fecha")
      .gte("fecha", desde);

    if (error) {
      avisarError("Error al cargar las ventas del día", error);
      return null;
    }

    return data;
  },

  // Los pagos de una orden, para el ticket de venta y el detalle del Historial.
  async pagosDeOrden(ordenId) {
    const { data, error } = await db
      .from("pagos_venta")
      .select("metodo_pago, monto, fecha, efectivo_recibido, cambio, cobrado_por")
      .eq("orden_id", ordenId)
      .order("fecha", { ascending: true });

    if (error) {
      avisarError("Error al cargar los pagos de la orden", error);
      return null;
    }

    return data;
  },

  // Historial: ordenes de cualquier estado, la mas nueva primero, con filtros
  // que se combinan (todos opcionales):
  //   folio     numero de orden exacto
  //   nombre    parte del nombre o la referencia
  //   telefono  parte del telefono (solo digitos)
  //   desde / hasta   Date, por fecha de ALTA de la orden (dias completos)
  //   estado    "abierta" | "por_preparar" | "servido" | "listo" | "cerrada" | "cancelada"
  // Pagina de `limite` desde `inicio`. Devuelve { filas, total } o null.
  async historialOrdenes(filtros = {}, { inicio = 0, limite = 50 } = {}) {
    let consulta = db
      .from("ordenes")
      .select(`
        id, folio, tipo, estado, estado_preparacion, nombre_cliente, referencia,
        telefono_cliente, created_at, closed_at, mesa_id, empleado_id,
        cancelada_at, cancelada_por, cancelacion_autorizo, motivo_cancelacion, detalle_cancelacion,
        mesas ( numero ),
        orden_items ( cantidad, precio_unitario, pagado )
      `, { count: "exact" })
      .order("folio", { ascending: false })
      .range(inicio, inicio + limite - 1);

    if (filtros.folio) consulta = consulta.eq("folio", filtros.folio);

    if (filtros.nombre) {
      // Lo que rompe la sintaxis de `or` de PostgREST se quita.
      const texto = filtros.nombre.replace(/[,()*%\\"]/g, " ").trim();
      if (texto) consulta = consulta.or(`nombre_cliente.ilike.*${texto}*,referencia.ilike.*${texto}*`);
    }

    if (filtros.telefono) consulta = consulta.ilike("telefono_cliente", `%${filtros.telefono}%`);
    if (filtros.desde) consulta = consulta.gte("created_at", filtros.desde.toISOString());
    if (filtros.hasta) consulta = consulta.lt("created_at", filtros.hasta.toISOString());

    switch (filtros.estado) {
      case "abierta":
      case "cerrada":
      case "cancelada":
        consulta = consulta.eq("estado", filtros.estado);
        break;
      case "por_preparar":
        consulta = consulta.eq("estado", "abierta").in("estado_preparacion", ["pendiente", "en_produccion"]);
        break;
      case "servido":
      case "listo":
        consulta = consulta.eq("estado", "abierta").eq("estado_preparacion", filtros.estado);
        break;
    }

    const { data, error, count } = await consulta;

    if (error) {
      avisarError("Error al consultar el historial", error);
      return null;
    }

    return { filas: data, total: count ?? data.length };
  },

  // Resumen de las ordenes abiertas para el panel: mesas ocupadas, lo que
  // falta por preparar y la actividad reciente. Sin renglones: es ligera.
  async ordenesAbiertasResumen() {
    const { data, error } = await db
      .from("ordenes")
      .select("id, folio, tipo, mesa_id, estado_preparacion, nombre_cliente, referencia, total, created_at, mesas ( numero )")
      .eq("estado", "abierta")
      .order("created_at", { ascending: false });

    if (error) {
      avisarError("Error al cargar las órdenes abiertas", error);
      return null;
    }

    return data;
  },

  // `campos` son las columnas de `ordenes`; devuelve la orden creada.
  async crearOrden(campos, mensaje = "Error al crear la cuenta") {
    const { data, error } = await db
      .from("ordenes")
      .insert([campos])
      .select()
      .single();

    if (error) {
      avisarError(mensaje, error);
      return null;
    }

    return data;
  },

  async actualizarTotalesOrden(ordenId, subtotal, total) {
    const { error } = await db
      .from("ordenes")
      .update({ subtotal, total })
      .eq("id", ordenId);

    if (error) {
      avisarError("Error al actualizar total de la cuenta", error);
      return false;
    }

    return true;
  },

  // Cambia columnas de una orden ABIERTA (datos del cliente, notas, totales,
  // estado de preparacion). Devuelve false si fallo o si ya no estaba abierta.
  async actualizarOrden(ordenId, campos, mensaje = "Error al actualizar la orden") {
    const { data, error } = await db
      .from("ordenes")
      .update(campos)
      .eq("id", ordenId)
      .eq("estado", "abierta")
      .select("id");

    if (error) {
      avisarError(mensaje, error);
      return false;
    }

    if (!data || data.length === 0) {
      ui.toast("La orden ya no está abierta: no se guardó el cambio", "aviso");
      return false;
    }

    return true;
  },

  // `estado`: un valor del check de ordenes.estado_preparacion
  // (ver modeloOrden.siguienteEstado). No toca el pago ni cierra la orden.
  async cambiarEstadoPreparacion(ordenId, estado) {
    const { error } = await db
      .from("ordenes")
      .update({ estado_preparacion: estado })
      .eq("id", ordenId)
      .eq("estado", "abierta");

    if (error) {
      avisarError("Error al cambiar el estado del pedido", error);
      return false;
    }

    return true;
  },

  // ----------------------------------------------------------
  // PAQUETES
  // ----------------------------------------------------------

  // Devuelve los paquetes con sus renglones, tal como vienen de la base.
  // Quien los pinta decide como aplanarlos.
  async paquetesDeOrden(ordenId) {
    const { data, error } = await db
      .from("orden_paquetes")
      .select(`
        id,
        nombre,
        created_at,
        orden_items (
          id,
          producto_id,
          nombre_personalizado,
          cantidad,
          precio_unitario,
          pagado,
          notas,
          productos (
            nombre
          ),
          orden_item_modificadores (
            nombre,
            precio_delta,
            modificadores ( grupo, clave )
          )
        )
      `)
      .eq("orden_id", ordenId)
      .order("created_at", { ascending: true });

    if (error) {
      avisarError("Error al cargar paquetes", error);
      return null;
    }

    return data;
  },

  async crearPaquete(ordenId, nombre, mensaje = "Error al crear paquete") {
    const { data, error } = await db
      .from("orden_paquetes")
      .insert([{ orden_id: ordenId, nombre }])
      .select()
      .single();

    if (error) {
      avisarError(mensaje, error);
      return null;
    }

    return data;
  },

  // Solo un paquete vacio: los renglones se borran antes (sus modificadores
  // se van en cascada).
  async eliminarPaquete(paqueteId) {
    const { error } = await db
      .from("orden_paquetes")
      .delete()
      .eq("id", paqueteId);

    if (error) {
      avisarError("Error al quitar el paquete", error);
      return false;
    }

    return true;
  },

  // Descartar un paquete desde el cobro: borra sus renglones sin pagar y luego
  // el paquete. Si otro cajero cobró algo mientras tanto, el paquete se queda:
  // la llave de orden_items es "on delete set null" y dejaría renglones
  // pagados sin paquete, fuera de la vista del cobro.
  async descartarPaquete(paqueteId) {
    const { error: errorItems } = await db
      .from("orden_items")
      .delete()
      .eq("paquete_id", paqueteId)
      .eq("pagado", false);

    if (errorItems) {
      avisarError("Error al quitar los productos del paquete", errorItems);
      return false;
    }

    const { count, error: errorCuenta } = await db
      .from("orden_items")
      .select("id", { count: "exact", head: true })
      .eq("paquete_id", paqueteId);

    if (errorCuenta) {
      avisarError("Error al revisar el paquete", errorCuenta);
      return false;
    }

    if (count > 0) {
      ui.toast("El paquete tiene productos cobrados: se quedó en la cuenta", "aviso");
      return false;
    }

    return this.eliminarPaquete(paqueteId);
  },

  // ----------------------------------------------------------
  // RENGLONES DE LA ORDEN
  // ----------------------------------------------------------

  async agregarItem(item, mensaje = "Error al agregar producto") {
    const { error } = await db
      .from("orden_items")
      .insert([item]);

    if (error) {
      avisarError(mensaje, error);
      return false;
    }

    return true;
  },

  async agregarItems(items, mensaje = "Error al agregar los productos") {
    const { error } = await db
      .from("orden_items")
      .insert(items);

    if (error) {
      avisarError(mensaje, error);
      return false;
    }

    return true;
  },

  // Un renglon que lleva modificadores (la gordita): primero el renglon, para
  // tener su id, y luego lo que lleva. No es atomico: si falla el segundo
  // paso el renglon queda con su precio correcto pero sin el detalle, y se
  // avisa. El dinero vive en `precio_unitario`, no en los modificadores.
  async agregarItemConModificadores(item, modificadores, mensaje = "Error al agregar producto") {
    const { data, error } = await db
      .from("orden_items")
      .insert([item])
      .select("id")
      .single();

    if (error) {
      avisarError(mensaje, error);
      return false;
    }

    const filas = modificadores.map(m => ({
      orden_item_id: data.id,
      modificador_id: m.modificador_id,
      nombre: m.nombre,
      precio_delta: m.precio_delta
    }));

    const { error: errorMods } = await db
      .from("orden_item_modificadores")
      .insert(filas);

    if (errorMods) {
      avisarError("Se guardó la gordita, pero no lo que lleva. Revisa la cuenta.", errorMods);
      return false;
    }

    return true;
  },

  async cambiarCantidadItem(itemId, cantidad, mensaje = "Error al actualizar producto") {
    const { error } = await db
      .from("orden_items")
      .update({ cantidad })
      .eq("id", itemId);

    if (error) {
      avisarError(mensaje, error);
      return false;
    }

    return true;
  },

  async eliminarItem(itemId) {
    const { error } = await db
      .from("orden_items")
      .delete()
      .eq("id", itemId);

    if (error) {
      avisarError("Error al eliminar producto", error);
      return false;
    }

    return true;
  },

  // ----------------------------------------------------------
  // COBRO
  // ----------------------------------------------------------
  // El cobro viejo (`cobrar_items`, un solo metodo y sin caja) se retiro en el
  // plan 016: el script 06 le quita el permiso a anon.

  // Plan 016: cobro con uno o varios pagos; exige caja abierta y guarda lo
  // recibido y el cambio del efectivo. `pagos`:
  //   [{ metodo: "efectivo", monto, recibido }, { metodo: "tarjeta", monto }]
  // Los montos deben sumar el total que calcula la base. Devuelve
  // { total_cobrado, items_cobrados, pendientes, cerrada, cambio, corte_id }.
  // `null` si fallo; `{ error }` con el mensaje de la base para que el cobro
  // sepa si fue porque la caja se cerro.
  async cobrarItemsPagos(ordenId, itemIds, pagos, empleadoId) {
    const { data, error } = await db.rpc("cobrar_items_pagos", {
      p_orden_id: ordenId,
      p_item_ids: itemIds,
      p_pagos: pagos,
      p_empleado_id: empleadoId
    });

    if (error) {
      avisarError(`Error al cobrar: ${error.message}`, error);
      return { error: error.message || "" };
    }

    return data;
  },

  // Cierra una cuenta cuyos renglones ya estan todos pagados (despues de
  // descartar o quitar lo ultimo que faltaba). La base decide si se puede: no
  // la cierra si queda algo sin pagar o si no tiene renglones. Devuelve
  // { cerrada, renglones, pendientes } o null si fallo.
  async cerrarOrdenPagada(ordenId) {
    const { data, error } = await db.rpc("cerrar_orden_pagada", { p_orden_id: ordenId });

    if (error) {
      avisarError("Error al cerrar la cuenta pagada", error);
      return null;
    }

    return data;
  },

  // ----------------------------------------------------------
  // CANCELACION (plan 016)
  // ----------------------------------------------------------

  // La base verifica la contrasena del admin (bcrypt) y que no haya pagos.
  // No avisa con toast: el dialogo muestra el motivo del rechazo. Devuelve
  // { folio, autorizo } o { error: mensaje }.
  // Plan 018: quien cancela va por su token (permiso `cancelar_pedido`). Si no
  // tiene `autorizar_cancelacion`, numero y contrasena de quien si lo tenga;
  // con el permiso van nulos. Devuelve `{ folio, autorizo }` o
  // `{ error, sesionVencida }`.
  async cancelarPedido(token, ordenId, motivo, detalle, autorizaNumero, autorizaPassword) {
    const { data, error } = await db.rpc("cancelar_pedido", {
      p_token: token,
      p_orden_id: ordenId,
      p_motivo: motivo,
      p_detalle: detalle || null,
      p_autoriza_numero: autorizaNumero || null,
      p_autoriza_password: autorizaPassword || null
    });

    if (error) {
      console.error("Error al cancelar el pedido", error);
      const mensaje = error.message || "No se pudo cancelar el pedido";
      return { error: mensaje, sesionVencida: /sesión venció/i.test(mensaje) };
    }

    return data || {};
  },

  // ----------------------------------------------------------
  // CAJA (plan 016)
  // ----------------------------------------------------------
  // Las tablas de caja solo se leen desde aqui; abrir, mover y cerrar pasan
  // por RPC, que validan las reglas (una sola caja abierta, montos, motivo).
  // Los errores de esas RPC traen el motivo en `error.message`.

  // La caja abierta, `null` si no hay, o `undefined` si la base no respondio.
  async cajaAbierta() {
    const { data, error } = await db
      .from("cortes_caja")
      .select("*")
      .eq("estado", "abierto")
      .maybeSingle();

    if (error) {
      avisarError("Error al consultar la caja", error);
      return undefined;
    }

    return data;
  },

  // Lo que se lleva cobrado y movido en un corte: pagos y movimientos.
  async movimientosDeCaja(corteId) {
    const [pagos, movimientos] = await Promise.all([
      db.from("pagos_venta").select("metodo_pago, monto, fecha").eq("corte_id", corteId),
      db.from("movimientos_caja").select("*").eq("corte_id", corteId).order("created_at", { ascending: true })
    ]);

    const error = pagos.error || movimientos.error;
    if (error) {
      avisarError("Error al cargar los movimientos de la caja", error);
      return null;
    }

    return { pagos: pagos.data, movimientos: movimientos.data };
  },

  async cortesCerrados(limite = 20) {
    const { data, error } = await db
      .from("cortes_caja")
      .select("*")
      .eq("estado", "cerrado")
      .order("folio", { ascending: false })
      .limit(limite);

    if (error) {
      avisarError("Error al cargar los cortes anteriores", error);
      return null;
    }

    return data;
  },

  async abrirCaja(empleadoId, fondo) {
    const { data, error } = await db.rpc("abrir_caja", { p_empleado_id: empleadoId, p_fondo: fondo });

    if (error) {
      avisarError(`No se abrió la caja: ${error.message}`, error);
      return null;
    }

    return data;
  },

  async registrarMovimientoCaja(empleadoId, tipo, monto, motivo) {
    const { data, error } = await db.rpc("registrar_movimiento_caja", {
      p_empleado_id: empleadoId,
      p_tipo: tipo,
      p_monto: monto,
      p_motivo: motivo
    });

    if (error) {
      avisarError(`No se registró el movimiento: ${error.message}`, error);
      return null;
    }

    return data;
  },

  // El esperado y la diferencia los calcula la base; devuelve el corte completo.
  async cerrarCaja(empleadoId, efectivoContado, notas) {
    const { data, error } = await db.rpc("cerrar_caja", {
      p_empleado_id: empleadoId,
      p_efectivo_contado: efectivoContado,
      p_notas: notas || null
    });

    if (error) {
      avisarError(`No se hizo el corte: ${error.message}`, error);
      return null;
    }

    return data;
  },

  // ----------------------------------------------------------
  // ADMINISTRACION DE CATALOGOS (plan 017)
  // ----------------------------------------------------------
  // Las tablas de catalogo solo se leen desde aqui. Los cambios pasan por las
  // RPC admin_*, que revisan el token de la sesion y el rol en la base.
  // Las que escriben devuelven `{ id }` o `{ error, sesionVencida }`, sin
  // aviso: el error de la base es para el usuario y la pantalla lo muestra
  // dentro del dialogo, junto al formulario.

  // Todos los productos, activos o no, con el nombre de su categoria.
  async productosAdmin() {
    const { data, error } = await db
      .from("productos")
      .select("id, nombre, categoria_id, precio_venta, precio_empleado, activo, grupos_modificadores")
      .order("nombre", { ascending: true });

    if (error) {
      avisarError("Error al cargar productos", error);
      return null;
    }

    return data;
  },

  async categoriasAdmin() {
    const { data, error } = await db
      .from("categorias")
      .select("id, nombre, padre_id, activa")
      .order("nombre", { ascending: true });

    if (error) {
      avisarError("Error al cargar categorías", error);
      return null;
    }

    return data;
  },

  async adminGuardarProducto(token, producto) {
    return rpcAdmin("admin_guardar_producto", {
      p_token: token,
      p_id: producto.id || null,
      p_nombre: producto.nombre,
      p_categoria_id: producto.categoria_id,
      p_precio_venta: producto.precio_venta,
      p_precio_empleado: producto.precio_empleado,
      p_activo: producto.activo
    });
  },

  async adminGuardarCategoria(token, categoria) {
    return rpcAdmin("admin_guardar_categoria", {
      p_token: token,
      p_id: categoria.id || null,
      p_nombre: categoria.nombre,
      p_padre_id: categoria.padre_id || null,
      p_activa: categoria.activa
    });
  },

  // Todas las mesas, activas o no. `ordenes` trae solo las abiertas: si hay
  // alguna, la pantalla avisa antes de intentar desactivarla.
  async mesasAdmin() {
    const { data, error } = await db
      .from("mesas")
      .select("id, numero, nombre, activa, ordenes ( id )")
      .eq("ordenes.estado", "abierta")
      .order("numero", { ascending: true });

    if (error) {
      avisarError("Error al cargar mesas", error);
      return null;
    }

    return data;
  },

  // Lo de la gordita para administrarlo: grupos, todas las opciones (activas o
  // no) y las parejas sin comision con su motivo.
  async gorditaAdmin() {
    const [grupos, opciones, parejas] = await Promise.all([
      db.from("modificador_grupos").select("clave, nombre, minimo, maximo, precio_combinada, orden")
        .order("orden", { ascending: true }),
      db.from("modificadores").select("id, grupo, nombre, clave, precio_delta, activo")
        .order("nombre", { ascending: true }),
      db.from("modificador_excepciones").select("modificador_id, con_modificador_id, motivo")
    ]);

    const error = grupos.error || opciones.error || parejas.error;

    if (error) {
      avisarError("Error al cargar los guisos", error);
      return null;
    }

    return { grupos: grupos.data, opciones: opciones.data, parejas: parejas.data };
  },

  async adminGuardarModificador(token, opcion) {
    return rpcAdmin("admin_guardar_modificador", {
      p_token: token,
      p_id: opcion.id || null,
      p_grupo: opcion.grupo,
      p_nombre: opcion.nombre,
      p_precio_delta: opcion.precio_delta,
      p_activo: opcion.activo,
      // "" quita la clave; null (o sin el campo) deja la que tenía
      p_clave: opcion.clave ?? null
    });
  },

  async adminGuardarPrecioCombinada(token, grupo, precio) {
    return rpcAdmin("admin_guardar_precio_combinada", { p_token: token, p_grupo: grupo, p_precio: precio });
  },

  async adminAgregarPareja(token, a, b, motivo) {
    return rpcAdmin("admin_agregar_pareja", {
      p_token: token, p_modificador_id: a, p_con_modificador_id: b, p_motivo: motivo
    });
  },

  async adminQuitarPareja(token, a, b) {
    return rpcAdmin("admin_quitar_pareja", { p_token: token, p_modificador_id: a, p_con_modificador_id: b });
  },

  // Empleados: la tabla no se lee directo; la RPC revisa el token y el permiso
  // `empleados`. El sueldo llega nulo sin `ver_sueldos`; `es_usuario` y
  // `usuario_activo` dicen si entra al sistema. `{ lista }` o `{ error, sesionVencida }`.
  async adminListarEmpleados(token) {
    const { data, error } = await db.rpc("admin_listar_empleados", { p_token: token });

    if (error) {
      console.error("Error en admin_listar_empleados", error);
      const mensaje = error.message || "No se pudieron cargar los empleados";
      return { error: mensaje, sesionVencida: /sesión venció/i.test(mensaje) };
    }

    return { lista: data };
  },

  // El personal, sin contrasena ni rol (eso es de Usuarios, plan 018). Sin el
  // permiso ver_sueldos la base ignora el sueldo: en un alta queda en 0 y en un
  // cambio se conserva.
  async adminGuardarEmpleado(token, e) {
    return rpcAdmin("admin_guardar_empleado", {
      p_token: token,
      p_id: e.id || null,
      p_numero: e.numero_empleado,
      p_nombre: e.nombre,
      p_telefono: e.telefono || null,
      p_sueldo_semanal: e.sueldo_semanal ?? null,
      p_activo: e.activo
    });
  },

  // ---------- usuarios, roles y permisos (plan 018) ----------

  // id -> nombre de todo el personal (activos e inactivos), para decir quien
  // abrio una caja, tomo una orden o cobro. `empleados` no es legible por anon:
  // la RPC devuelve solo id y nombre. Si falla, un Map vacio: la pantalla sigue
  // funcionando y solo pierde los nombres.
  async nombresEmpleados() {
    const { data, error } = await db.rpc("nombres_empleados");

    if (error) {
      console.error("Error al cargar los nombres del personal", error);
      return new Map();
    }

    return new Map((data || []).map(e => [e.id, e.nombre]));
  },

  // El catalogo de permisos: solo nombres, legible por anon.
  async permisos() {
    const { data, error } = await db
      .from("permisos")
      .select("clave, nombre, tipo, descripcion, orden")
      .order("orden", { ascending: true });

    if (error) {
      avisarError("Error al cargar los permisos", error);
      return null;
    }

    return data;
  },

  async adminListarUsuarios(token) {
    return rpcLista("admin_listar_usuarios", { p_token: token });
  },

  async adminEmpleadosSinUsuario(token) {
    return rpcLista("admin_empleados_sin_usuario", { p_token: token });
  },

  async adminListarRoles(token) {
    return rpcLista("admin_listar_roles", { p_token: token });
  },

  // `password` nula deja la contrasena; `permisos_extra` nulo deja los extras.
  async adminGuardarUsuario(token, u) {
    return rpcAdmin("admin_guardar_usuario", {
      p_token: token,
      p_id: u.id || null,
      p_empleado_id: u.empleado_id || null,
      p_rol_id: u.rol_id,
      p_activo: u.activo,
      p_password: u.password || null,
      p_permisos_extra: u.permisos_extra ?? null
    });
  },

  async adminGuardarRol(token, rol) {
    return rpcAdmin("admin_guardar_rol", {
      p_token: token,
      p_id: rol.id || null,
      p_nombre: rol.nombre,
      p_descripcion: rol.descripcion || null,
      p_activo: rol.activo,
      p_permisos: rol.permisos
    });
  },

  async adminGuardarMesa(token, mesa) {
    return rpcAdmin("admin_guardar_mesa", {
      p_token: token,
      p_id: mesa.id || null,
      p_numero: mesa.numero,
      p_nombre: mesa.nombre || null,
      p_activa: mesa.activa
    });
  }

};

// Llamada comun de las RPC admin_*. `sesionVencida` le dice a la pantalla que
// mande al login en lugar de dejar al usuario reintentando.
async function rpcAdmin(funcion, parametros) {
  const { data, error } = await db.rpc(funcion, parametros);

  if (error) {
    console.error(`Error en ${funcion}`, error);
    const mensaje = error.message || "No se pudo guardar";
    return { error: mensaje, sesionVencida: /sesión venció/i.test(mensaje) };
  }

  return { id: data };
}

// Igual, para las RPC con token que leen una lista: `{ lista }` o `{ error, sesionVencida }`.
async function rpcLista(funcion, parametros) {
  const { data, error } = await db.rpc(funcion, parametros);

  if (error) {
    console.error(`Error en ${funcion}`, error);
    const mensaje = error.message || "No se pudo cargar";
    return { error: mensaje, sesionVencida: /sesión venció/i.test(mensaje) };
  }

  return { lista: data || [] };
}
