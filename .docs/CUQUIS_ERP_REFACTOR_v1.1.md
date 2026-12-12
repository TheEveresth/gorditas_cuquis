# Cuquis ERP — Especificación de refactorización UI/UX del POS

> Revisión 1.1: operación actual mediante comandas térmicas; KDS dedicado reservado para una fase futura.

## 1. Rol y objetivo

Actúa como ingeniero senior de frontend, arquitecto de software y diseñador UX especializado en ERP y puntos de venta para restaurantes. Refactoriza el POS existente de Gorditas Cuquis para convertirlo en una interfaz comercial moderna, coherente, rápida y mantenible, preparada para crecer hacia un ERP multisucursal. El nombre Cuquis ERP es una propuesta de identidad del software; conserva el nombre y logotipo oficiales cuando corresponda.

No construyas una aplicación nueva ni sustituyas funcionalidad real por datos de demostración. El objetivo es mejorar la presentación, composición y mantenibilidad del sistema existente, respetando sus reglas de negocio.

## 2. Antes de modificar código

1. Inspecciona el repositorio: stack, estructura, rutas, layouts, estilos, dependencias, componentes, autenticación, permisos, estado, servicios, modelos, API, persistencia y pruebas.
2. Lee las instrucciones del proyecto (CLAUDE.md, README y equivalentes). Comprueba el estado de Git; no sobrescribas cambios ajenos ni reviertas trabajo existente.
3. Identifica las pantallas y los flujos actuales: login, panel principal, nueva orden, configurador de gorditas, mesas, cuentas por mesa, pedidos pendientes/cola de cocina, edición y cobro si existen.
4. Documenta qué se puede reutilizar, qué está duplicado, qué archivos requieren cambios y qué comportamiento debe permanecer intacto. Distingue hechos comprobados de propuestas.
5. Presenta un plan incremental y una lista de decisiones pendientes. Si encuentras una ambigüedad de negocio, conserva la regla existente; si no puede determinarse, solicita confirmación antes de cambiarla. No bloquees mejoras visuales independientes por esa incertidumbre.
6. Ejecuta las verificaciones disponibles antes de modificar código para distinguir fallos preexistentes de regresiones.

Utiliza las tecnologías ya instaladas. No migres de framework, no impongas TypeScript, Tailwind, shadcn/ui u otra biblioteca si no forman parte del proyecto. Evalúa dependencias nuevas únicamente si aportan valor y son compatibles; justifica cualquier incorporación. No cambies esquemas, contratos API, autenticación, permisos ni reglas de precios como parte de un rediseño visual sin aprobación explícita.

## 3. Dirección visual

Estilo: ERP corporativo moderno con identidad gastronómica sutil. Referencias conceptuales: claridad del catálogo de Square, operación de cocina de Toast, modularidad de Odoo y consistencia de componentes de shadcn/ui. No copies sus marcas ni interfaces literalmente.

- Superficies blancas, fondo gris muy claro, navegación espresso, naranja tostado como acento.
- Evita el beige dominante, degradados innecesarios, sombras intensas, tarjetas gigantes y radios exagerados.
- Tipografía Inter, con fallback a system-ui; utiliza recursos locales o existentes cuando sea posible.
- Iconografía uniforme de trazo, preferentemente Lucide si es compatible; no uses emojis como iconos de interfaz.
- Jerarquía visual clara: títulos, información secundaria, valores monetarios y acciones.
- Prioriza la velocidad de atención sobre la decoración. Las fotografías de productos son opcionales y no deben reducir la densidad operativa. No inventes imágenes o logotipos.

### Tokens de diseño

Centraliza los tokens en el mecanismo de estilos del proyecto (variables CSS, tema o equivalente). No disperses valores hexadecimales por las pantallas.

| Token | Valor propuesto | Uso |
|---|---|---|
| brand-sidebar | #30231F | Navegación espresso |
| brand-primary | #D97724 | Acentos y marca |
| action-primary | #B45309 | Botones con texto blanco, previa comprobación de contraste |
| action-hover | #92400E | Hover/pressed |
| brand-soft | #FFF0E0 | Selecciones y fondos suaves |
| bg-app | #F7F8FA | Fondo general |
| bg-surface | #FFFFFF | Superficies |
| text-primary | #252A34 | Texto principal |
| text-secondary | #667085 | Texto secundario |
| border-default | #E2E5E9 | Divisores y bordes |
| success | #16865B | Estados exitosos |
| warning | #D99A17 | Pendientes y alertas |
| info | #3478CD | Información/preparación |
| danger | #C83F49 | Errores y acciones destructivas |

Los colores de estado son referencias; utiliza variantes accesibles para texto y fondos, verificando contraste. No dependas exclusivamente del color para comunicar estados. El naranja original se conserva como acento, pero se propone uno más oscuro para botones con texto blanco.

- Espaciado: escala de 4, 8, 12, 16, 24 y 32 px.
- Radios: 6–10 px para controles y paneles; hasta 12 px para diálogos.
- Sombras: sutiles y reservadas para elementos elevados (modal, menú, etc.).
- Tipografía orientativa: cuerpo 14–16 px, información secundaria 12–14 px, títulos de pantalla 24–28 px, KPIs 24–32 px. No uses fuentes diminutas para información operativa.
- Objetivos táctiles: preferentemente 44–48 px como mínimo en controles críticos; separa acciones destructivas de las principales.
- Botones: primary, secondary, outline, ghost, danger; tamaños coherentes; estados focus-visible, hover, pressed, disabled y loading.
- Formato de moneda: conserva la configuración vigente; para MXN, usa formateo consistente con es-MX y precisión conforme a las reglas actuales.

## 4. Arquitectura de componentes

Adapta los siguientes nombres conceptuales a las convenciones reales del repositorio; no son una obligación de crear un archivo por cada elemento. Extrae componentes cuando exista reutilización real, complejidad propia o una responsabilidad claramente separable. Evita abstracciones prematuras y componentes gigantes con decenas de props.

```text
UI compartida
  Button / IconButton
  Input / SearchInput / Textarea / Select
  Card / Badge / StatusBadge
  Dialog / Drawer / Tabs / SegmentedControl
  DataTable / EmptyState / LoadingState / ErrorState
  QuantityStepper / MoneyDisplay / ConfirmDialog
Layout
  AppShell / Sidebar / Topbar / PageHeader
  AuthLayout / PosLayout
Módulo POS
  ProductCatalog / CategoryFilter / ProductCard
  OrderPanel / OrderTypeSelector / CustomerDetails
  PackageTabs / PackageSection / OrderItem
  OrderSummary / OrderActions
  ProductConfigurator / ModifierGroup / ModifierOption
  ConfigurationSummary / PriceBreakdown
Mesas
  TableCard / TableGrid / TableAccounts
Cocina
  OrderTrackingBoard / OrderStatusColumn / OrderTrackingCard
Impresión de comandas
  KitchenTicketFormatter / KitchenTicketPreview / PrintStatus / ReprintAction
  Servicio de impresión y adaptador de impresora (según stack existente)
Dashboard
  MetricCard / QuickAction / RecentOrders
```

### Principios técnicos

- Separa UI genérica, componentes de dominio, pantallas, servicios y lógica de negocio según la arquitectura existente.
- Los componentes UI no deben consultar directamente la base de datos ni conocer reglas específicas de gorditas.
- Reutiliza servicios y modelos existentes. Evita duplicar cálculos, validaciones, traducciones o catálogos en componentes.
- Mantén una única fuente de verdad para carrito, selección de paquete, totales y estados. Los totales derivados no deben desincronizarse del detalle.
- Conserva la precisión monetaria y validación del servidor existentes. No confíes en el precio calculado por la UI como autorización final del cobro.
- Usa eventos/props, hooks, composables o mecanismos equivalentes propios del stack. No introduzcas estado global innecesario.
- Mantén lógica de autorización en servidor y controles de visibilidad en UI; ocultar un módulo no sustituye sus permisos.
- Usa nombres claros, convenciones del repositorio, archivos cohesionados y comentarios solo cuando expliquen decisiones no evidentes.
- Evita reconstruir todo el CSS o mantener dos sistemas visuales permanentes. Retira estilos obsoletos únicamente después de verificar que no tienen consumidores.

## 5. Layout empresarial

### AppShell

- Barra lateral espresso persistente y plegable, con logotipo/identidad, iconos consistentes, agrupaciones y estado activo.
- Barra superior blanca y compacta con título o breadcrumb, empleado conectado y sucursal activa si existe en los datos. Estado de caja solo si está realmente implementado.
- Navegación según permisos y rutas reales. No muestres módulos ficticios como si fueran funcionales.
- Agrupación futura: General (panel); Operaciones (POS, órdenes, mesas, seguimiento de pedidos, caja); Administración (productos, inventarios, compras, proveedores, empleados); Dirección (reportes, finanzas, sucursales, auditoría).
- Implementa ahora exclusivamente los módulos disponibles; deja documentada la extensión futura, sin rutas vacías ni datos falsos.
- En POS utiliza navegación compacta/plegada para maximizar el área de trabajo. En tablet vertical, sidebar como drawer si resulta necesario.
- El cierre de sesión debe seguir utilizando el flujo de autenticación existente.

## 6. Pantallas a refactorizar

### 6.1 Inicio de sesión

Diseño dividido: panel corporativo espresso con identidad del negocio y mensaje breve; formulario blanco con número de empleado, contraseña y botón principal. En pantallas pequeñas, prioriza el formulario. Mantén labels visibles, foco, errores de credenciales, estado de carga y envío con Enter. Conserva autenticación, restricciones y comportamiento de sesión. No introduzcas credenciales de ejemplo reales.

### 6.2 Panel principal

- Elimina la tarjeta de bienvenida de ancho y altura excesivos; usa un encabezado compacto.
- KPIs compactos: ventas de hoy, órdenes de hoy, mesas ocupadas y pedidos por preparar si se dispone de datos reales.
- Accesos rápidos: nueva orden, mesas, seguimiento de pedidos y caja si existe.
- Añade actividad reciente o gráfica por hora solamente si hay una fuente real y una consulta adecuada. No inventes cifras ni generes métricas engañosas.
- Revisa qué significan los contadores actuales (abiertas, cobradas, del día, etc.); conserva sus definiciones o reporta inconsistencias por separado.

### 6.3 Punto de venta — máxima prioridad

Diseño de dos paneles: catálogo aproximadamente 60–65% y orden 35–40%, ajustables según resolución. No fuerces proporciones si perjudican legibilidad.

**Catálogo**
- Encabezado compacto, buscador por nombre y filtros de categorías visibles. Incluye producto rápido si existe.
- Gorditas como categoría inicial propuesta, si no contradice un flujo configurado; conserva acceso a Todos, Bebidas, Conservas, Extras, Otros y Postres.
- Cuadrícula adaptable de tarjetas compactas con nombre, precio y disponibilidad real. Acción de agregar claramente identificable.
- No uses iconos genéricos que confundan guisos. Las imágenes son opcionales.
- Scroll propio del catálogo cuando corresponda, sin ocultar filtros esenciales.

**Orden**
- Encabezado con tipo de pedido (para llevar / en mesa) mediante selector segmentado; mesa visible cuando corresponda.
- Nombre y teléfono del cliente según reglas actuales. Permite colapsar datos secundarios sin hacer opcional un campo actualmente obligatorio ni perder datos capturados.
- Paquetes/platos siempre accesibles: selección, creación y manejo existente. Destaca el paquete activo para evitar asignar productos al equivocado.
- Lista de productos con cantidad, nombre, modificadores, notas, precio unitario e importe; acciones de editar, eliminar y ajustar cantidad conforme a reglas existentes.
- Notas generales y excepciones accesibles pero sin ocupar todo el panel; indica visualmente cuando contienen información.
- Footer persistente con cantidad total, total monetario y acción Guardar orden; Vaciar como acción secundaria destructiva con confirmación cuando corresponda.
- Scroll independiente de artículos; evita scroll anidado innecesario. Total y acción principal deben permanecer visibles en resoluciones objetivo.
- Conserva diferencias entre guardar, actualizar, enviar a cocina y cobrar. No unifiques acciones que tengan efectos de negocio distintos.

**Adición rápida (propuesta condicionada)**: una acción puede agregar el producto estándar y otra abrir el configurador. Implementa únicamente cuando existan valores predeterminados válidos y el flujo actual permita omitir el modal sin perder validaciones. De lo contrario, conserva la apertura del configurador. Evita adiciones accidentales y permite editar después si el flujo existente lo admite.

### 6.4 Configurador de gorditas — máxima prioridad

Refactoriza el modal actual hacia un componente de dominio reutilizable `ProductConfigurator` (o nombre equivalente). Conserva el producto de origen y sus reglas. No codifiques un catálogo fijo de guisos ni precios de las capturas.

**Composición propuesta en escritorio/tablet horizontal**
- Diálogo ancho, aproximadamente 760–960 px según contenido; altura máxima acorde al viewport (p. ej. 90dvh), sin desbordar la pantalla.
- Encabezado fijo: nombre del producto, categoría, precio base y cerrar.
- Cuerpo de dos columnas: configuración a la izquierda (60–65%) y resumen a la derecha (35–40%).
- Footer fijo: cantidad si está soportada, total, Cancelar y Agregar a la orden (o Guardar cambios al editar).
- Solo el cuerpo debe desplazarse cuando haga falta. Nunca ocultes las acciones por expandir guisos.
- En pantallas estrechas, una columna, resumen compacto y footer persistente; usar diálogo de pantalla completa si es necesario.

**Configuración**
1. Tortilla: opciones de selección única, obligatorias según lógica actual, con suplemento visible cuando aplique.
2. Guisos: producto inicial preseleccionado. Mostrar opciones en cuadrícula compacta, preferentemente sin paso intermedio para combinar, siempre que se mantenga el significado del guiso original. Si la selección expandida satura la pantalla, utilizar una sección desplegable sin mover el footer.
3. Extras: opciones con suplemento visible; respetar límites y compatibilidades reales.
4. Nota para cocina: texto libre según validación existente.
5. Cantidad: permite configurar varias unidades idénticas solo si puede reutilizarse el mecanismo de cantidad sin romper agrupación, persistencia ni cocina. Si no existe soporte, documenta y separa esta extensión del refactor visual.

**Estados de opciones**
- Disponible: fondo blanco y borde neutro.
- Seleccionado: fondo naranja suave, borde de acento e icono de check o radio.
- No disponible: deshabilitado con etiqueta explicativa, solo si existe disponibilidad real.
- Al alcanzar un límite válido, comunica el motivo y permite deseleccionar. No asumas que siempre se permite combinar exactamente dos guisos.

**Resumen y precio**
- Muestra tortilla, guisos seleccionados, extras y nota.
- Desglose de precio base, suplementos, precio unitario, cantidad y total.
- Actualización inmediata con la lógica de precios existente.
- Las capturas muestran discada $14, harina +$1 y pico de gallo +$2, únicamente como ejemplo observado. No son fuente normativa de precios.
- No asumas que combinar guisos es gratis, que todos tienen el mismo precio, ni que se permiten todas las combinaciones. Inspecciona la implementación actual.
- Sin una configuración válida, deshabilita Agregar y muestra el motivo. Evita envíos duplicados.

**Edición e integración**
- Agrega el producto al paquete/plato activo y conserva todos los modificadores en orden, edición, persistencia y cocina.
- Al editar, precarga la configuración original. Cancelar no debe modificar la orden.
- Agrupa líneas únicamente cuando sus configuraciones, precio aplicable, notas y pertenencia a paquete sean equivalentes según reglas actuales.
- No cambies el esquema de modificadores ni inventes una API genérica. Si los datos actuales ya permiten parametrización, utiliza grupos con tipo de selección, límites, opciones y suplementos; si no, adapta la UI a lo existente y documenta una evolución futura separada.
- Accesibilidad: foco inicial, confinamiento de foco, Escape según política de cambios, restauración del foco al cerrar, labels y semántica de diálogo. Si hay cambios sin guardar, evita pérdida accidental según patrón existente.

### 6.5 Gestión de mesas y cuentas

- Encabezado compacto con resumen de mesas libres y ocupadas, calculado desde datos reales.
- Cuadrícula de mesas con número, estado textual, cuentas abiertas y total actual. Icono discreto opcional; no inventes plano físico ni capacidad.
- Disponible y ocupada deben distinguirse claramente sin depender solo del color.
- Al entrar a una mesa: encabezado, Nueva orden, búsqueda y listado/tabla compacta de cuentas (folio, cliente, importe, notas y acciones existentes).
- Mantén varias cuentas por mesa, edición y cobro independientes. No cierres una mesa mientras existan cuentas que, según reglas actuales, deban mantenerla ocupada.

### 6.6 Seguimiento de pedidos y comandas impresas

**Restricción operativa vigente:** Gorditas Cuquis no dispone de pantallas en cocina. Cuenta con una impresora térmica de tickets para entregar comandas físicas al personal. El KDS dedicado queda como evolución futura, no como requisito de esta fase. No elimines la cola existente: refactorízala como módulo de seguimiento desde el POS.

- Agrupa órdenes por estados reales, con tarjetas compactas, búsqueda, folio, mesa/para llevar, hora y acciones existentes. Conserva edición y cobro según permisos. No supongas nuevos estados persistentes ni exijas que el personal de cocina interactúe con una pantalla.
- Conserva la separación conceptual entre preparación, pago e impresión. Imprimir no equivale a preparar, entregar ni cobrar. Reporta limitaciones del modelo existente antes de proponer cambios.
- El estado de preparación se actualizará desde el POS conforme al flujo operativo vigente. No supongas confirmación automática desde cocina.

**Flujo propuesto de impresión**

1. Guardar y confirmar la persistencia de la orden usando el mecanismo existente.
2. Generar una comanda a partir de la orden confirmada, no del carrito provisional.
3. Enviar automáticamente la comanda a la impresora si la integración y el flujo son aprobados y compatibles; en caso contrario, proporcionar una acción explícita de impresión desde el POS. Si ya existe impresión, reutilizarla y conservar su comportamiento hasta aprobar cambios.
4. Mostrar el resultado conocido del envío, sin afirmar que el papel salió físicamente cuando el dispositivo o el controlador no pueda confirmarlo.
5. Permitir reintentos y reimpresión autorizada sin crear otra orden ni duplicar cobros. Identificar las copias como REIMPRESIÓN y conservar folio original. Prevenir doble clic y reenvíos automáticos ambiguos; una impresión de resultado desconocido requiere revisión del operador.

**Formato de comanda para cocina**

- Diseño monocromático, compacto y legible, adaptado al ancho imprimible real. Verificar modelo, ancho de papel (58/80 mm u otro), controlador, conexión, codificación de caracteres, avance y corte disponible. No asumir cortador automático.
- Encabezado GORDITAS CUQUIS / COMANDA COCINA; folio visible, fecha/hora, tipo de pedido y mesa o identificador del cliente cuando sea operativo. Evitar datos personales innecesarios como teléfonos.
- Separar paquetes/platos, cantidades, guisos simples y combinados, tortilla, extras y notas por artículo. Mostrar también notas generales claramente diferenciadas. No agrupar configuraciones distintas ni perder modificadores.
- No mostrar precios, impuestos, cambio ni información de pago en la comanda de cocina. El ticket de venta para el cliente es un documento separado y debe conservar su flujo existente.
- Ejemplo ilustrativo (no es un requisito de ancho fijo ni datos reales):

```text
       GORDITAS CUQUIS
        COMANDA COCINA
------------------------------
ORDEN #0043       PARA LLEVAR
Hora: 09:42
------------------------------
PAQUETE 1
  3 x GORDITA COMBINADA
      Harina
      Discada + Frijoles
      Extra: Pico de gallo
      NOTA: Bien doradas
  2 x GORDITA HUEVO VERDE
      Maiz
------------------------------
PAQUETE 2
  1 x GORDITA CHICHARRON
      Maiz
      NOTA: Blandita
------------------------------
TOTAL: 6 GORDITAS
```

**Arquitectura y confiabilidad**

- Audita el mecanismo de impresión existente, el sistema operativo, la conexión y el lugar donde se ejecuta el POS. No impongas ESC/POS, impresión del navegador, agente local o servidor de impresión sin comprobar compatibilidad. Una aplicación web remota no puede asumir acceso directo a una impresora USB local; no prometas impresión silenciosa sin mecanismo compatible.
- Separa el formateo de la comanda, la solicitud de impresión y el transporte/controlador. Reutiliza datos y servicios existentes; evita acoplar la impresora a componentes visuales o duplicar la lógica de órdenes. Una vista previa es opcional y no debe bloquear el flujo habitual.
- Si falla la impresión, conserva la orden guardada y permite recuperarla desde seguimiento; nunca reviertas una venta válida por un fallo de papel, conexión o controlador. Distingue fallo confirmado, envío aceptado y resultado desconocido cuando la integración lo permita.
- Si la orden cambia después de imprimir, propone una comanda de modificación con folio y cambios (altas, bajas o ajustes) claramente identificados, o una comanda actualizada que indique que sustituye a la anterior. Nunca reimprimas silenciosamente toda la orden como si fuera nueva. Confirma con el negocio cuál estrategia utilizar antes de implementarla.
- Si se requiere persistencia de trabajos de impresión, historial, identificadores de idempotencia o cambios de API/BD, presenta una propuesta separada y solicita aprobación. No simules garantías de impresión exactamente una vez ni estados que el hardware no reporte.
- Diseña un modelo de presentación de pedidos reutilizable por comandas y un futuro KDS, preservando las reglas actuales. No desarrolles ahora pantallas dedicadas para cocina, sincronización nueva ni infraestructura de tiempo real innecesaria.

### 6.7 Edición, cobro y caja (si existen)

Aplica el mismo sistema visual a estas pantallas/diálogos: importe destacado, conceptos claros, acciones y estados consistentes, validaciones visibles y prevención de doble envío. Conserva medios de pago, cambio, impresiones, recibos, cancelaciones, cortes y permisos existentes. No implementes funcionalidades financieras nuevas a partir de esta especificación.

## 7. Responsive, accesibilidad y rendimiento

- Comprueba escritorio 1440×900 y 1366×768, tablet horizontal 1024×768 y tablet vertical 768×1024; prueba móvil estrecho como fallback cuando aplique.
- Sin overflow horizontal global ni controles críticos fuera de pantalla. En móvil, permite alternar catálogo/orden o usar drawer manteniendo el total accesible y el estado intacto.
- Navegación por teclado, foco visible, labels, mensajes de error asociados, contraste WCAG AA cuando corresponda y estados con texto/icono además de color.
- Maneja loading, vacío, error, deshabilitado y guardado; evita pantallas en blanco y pérdida de órdenes ante errores.
- No agregues animaciones pesadas ni solicitudes por cada render. Conserva estrategias de caché y sincronización existentes; optimiza solamente cuellos de botella comprobados.
- No incluyas secretos, credenciales, datos personales reales ni registros sensibles en ejemplos, capturas o logs.

## 8. Implementación incremental

Ejecuta por etapas; cada etapa debe quedar verificable. En lugar de una reescritura masiva, aplica cambios pequeños y cohesionados.

| Etapa | Alcance | Condición de salida |
|---|---|---|
| 0 | Auditoría, inventario de archivos y pruebas base | Plan y reglas existentes identificadas |
| 1 | Tokens y componentes UI compartidos | Estilos coherentes sin alterar flujos |
| 2 | AppShell, navegación, login y panel | Acceso y navegación preservados |
| 3 | POS y configurador | Toma de órdenes y personalización verificadas |
| 4 | Mesas, cuentas, seguimiento y comandas térmicas | Estados preservados; impresión validada o limitaciones documentadas |
| 5 | Edición/cobro existentes, responsive, limpieza y pruebas | Validaciones completas y reporte final |

Primero presenta el diagnóstico y el plan con rutas/archivos reales. Después implementa las etapas acordadas. Si una modificación requiere migraciones, dependencias importantes, cambios de contrato, permisos o reglas comerciales, detente para pedir aprobación de ese cambio específico. No despliegues a producción, no ejecutes migraciones destructivas ni hagas push sin autorización.

## 9. Criterios de aceptación y pruebas

Ejecuta lint, typecheck (si aplica), build y pruebas existentes según scripts reales. Añade pruebas focalizadas siguiendo el stack y convenciones del proyecto; no afirmes haber ejecutado algo que no esté disponible. Comprueba manualmente o mediante automatización disponible:

- [ ] Login correcto/incorrecto, cierre de sesión y rutas protegidas.
- [ ] Navegación por módulos y visibilidad según permisos existentes.
- [ ] Buscar, filtrar y seleccionar productos con catálogo real.
- [ ] Crear orden para llevar y para mesa, respetando validaciones actuales.
- [ ] Crear/seleccionar paquetes y agregar artículos al paquete correcto.
- [ ] Configurar maíz/harina, guiso simple/combinado, extras y nota con precios reales.
- [ ] Cancelar configurador sin efectos, editar conservando configuración si se admite, validar cantidad y total.
- [ ] Verificar límites de selección y precios de guisos especiales conforme al código original.
- [ ] Comprobar que configuraciones distintas no se fusionan indebidamente y que persisten después de guardar/recargar.
- [ ] Mantener total y acciones accesibles al desplazar catálogo, orden y modal.
- [ ] Gestionar múltiples cuentas de una mesa y conservar sus importes.
- [ ] Mostrar en seguimiento cantidades, guisos, paquetes, extras y notas; probar transiciones existentes.
- [ ] Verificar formato de comanda con paquetes, guisos combinados, tortillas, extras, notas extensas, caracteres españoles y ancho real de papel.
- [ ] Comprobar impresión de una orden persistida, prevención de duplicados, reimpresión identificada y recuperación tras fallo de impresora sin duplicar orden ni cobro.
- [ ] Verificar que comanda y recibo de venta son documentos distintos y que imprimir no modifica estados de preparación o pago.
- [ ] Probar cambios posteriores a la impresión según estrategia aprobada; realizar prueba física en la impresora disponible o declarar expresamente que queda pendiente.
- [ ] Editar/cobrar y verificar persistencia, recibos y permisos si existen.
- [ ] Gestionar errores de red/guardado sin duplicar ni perder órdenes.
- [ ] Verificar resoluciones objetivo, teclado, foco, contraste y estados visuales.
- [ ] Confirmar que no se alteraron contratos, reglas comerciales ni datos sin aprobación.

Usa una base de pruebas o entorno seguro; no efectúes cobros ni modificaciones sobre datos productivos para validar la UI. Si una prueba no puede ejecutarse, indícalo junto con los pasos para reproducirla.

## 10. Entregables y forma de trabajo

Al finalizar cada etapa, reporta brevemente:
- Archivos modificados y componentes creados/reutilizados.
- Qué cambió visualmente y qué funcionalidad se mantuvo.
- Comandos de verificación ejecutados y resultados reales.
- Regresiones detectadas, limitaciones, decisiones y pendientes.
- Capturas comparativas si el entorno permite obtenerlas, con datos ficticios o anonimizados.

Deja una guía breve del Design System y de cómo crear nuevas pantallas/componentes siguiendo la arquitectura existente. No sobrescribas CLAUDE.md ni otra documentación sin revisar su contenido y necesidad; registra instrucciones permanentes de manera compatible con el proyecto.

## 11. Instrucción inicial para esta sesión

Comienza por la etapa 0: inspecciona el repositorio, identifica el stack y los flujos actuales, y presenta un plan de refactorización concreto con archivos y componentes reales. No empieces con cambios masivos. Prioriza la preservación de comportamiento y la reutilización; una vez validado el plan, comienza por los tokens, componentes base y layout, y continúa con POS y configurador. Las decisiones visuales de este documento están aprobadas como dirección de diseño; las nuevas reglas comerciales y funcionalidades no lo están automáticamente.
