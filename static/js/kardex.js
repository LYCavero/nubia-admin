/**
 * Pantalla de kardex valorizado (HU22, RF16), separada de /inventario en la
 * ampliación de Sprint 2. Patrón B: toda la data se pide a la API con
 * apiFetch. Contrato verificado contra el backend (rama
 * feat/kardex-imagenes, app/api/admin/kardex.py):
 *
 * - GET /admin/productos?activo=true       (app/api/admin/productos.py, para el buscador de producto)
 * - GET /admin/marcas                      (app/api/admin/marcas.py, para el filtro de marca)
 * - GET /admin/productos/<id>/lotes         (app/api/admin/lotes.py, para el filtro de lote una vez elegido un producto)
 * - GET /admin/kardex                      (filtros: id_producto, id_marca, id_lote, tipo, fecha_desde, fecha_hasta, pagina, por_pagina)
 * - GET /admin/kardex/exportar              (mismos filtros, sin paginar, responde un .xlsx)
 *
 * El buscador de producto reutiliza el mismo patrón que tenía /inventario
 * (dropdown filtrado en memoria sobre la lista de productos activos ya
 * cargada, sin golpear la API en cada tecla); el resto de los filtros
 * (marca, lote, tipo, fechas) solo se aplican al presionar «Buscar», salvo
 * elegir un producto del buscador, que dispara la búsqueda de inmediato
 * (mismo comportamiento que tenía el kardex dentro de /inventario).
 */

let productosActivosCache = [];
let marcasCache = [];
let kardexCache = [];
let productoSeleccionado = null;
const KARDEX_POR_PAGINA = 10;
// Numero de secuencia de la ultima peticion de cargarKardex() disparada:
// mismo defecto que S2-T9 corrigio en productos.js con secuenciaProductos,
// para que una respuesta anterior mas lenta no pise el resultado de un
// filtro mas nuevo.
let secuenciaKardex = 0;

/**
 * Igual que `formatearMoneda` (admin-common.js), pero un costo nulo o
 * indefinido (movimiento histórico sin costear todavía, ver
 * "flask kardex recalcular" en el CLAUDE.md del backend) se muestra como
 * "—" en vez de "S/ 0.00"; un costo real de 0 sigue mostrándose como
 * "S/ 0.00".
 */
function formatearMonedaOGuion(valor) {
  return valor === null || valor === undefined ? '—' : formatearMoneda(valor);
}

document.addEventListener('DOMContentLoaded', () => {
  const buscador = document.getElementById('kardex-buscador-producto');
  buscador.addEventListener('input', debounce(filtrarProductosDropdown, 200));
  buscador.addEventListener('focus', filtrarProductosDropdown);
  document.addEventListener('click', (evento) => {
    const contenedor = document.getElementById('kardex-resultados-producto');
    if (contenedor && !evento.target.closest('.admin-buscador-producto')) {
      contenedor.classList.remove('show');
    }
  });

  document.getElementById('btn-buscar-kardex').addEventListener('click', () => cargarKardex(1));
  document.getElementById('btn-limpiar-kardex').addEventListener('click', limpiarFiltros);
  document.getElementById('btn-exportar-kardex').addEventListener('click', exportarKardex);
  document.getElementById('kardex-producto-chip-quitar').addEventListener('click', quitarProductoSeleccionado);

  // Defecto #2 (S2-T10): no pedir datos mientras el rol todavia no se sabe
  // permitido para este modulo (ver shell.js). Los listeners de arriba se
  // registran igual, sin esperar: son gratis y `mostrarSinAcceso()` ya
  // reemplaza este contenido si el modulo termina prohibido.
  accesoPermitido.then((permitido) => {
    if (!permitido) return;
    inicializar();
  });
});

async function inicializar() {
  await Promise.all([cargarProductosActivos(), cargarMarcas()]);

  const idPreseleccionado = new URLSearchParams(window.location.search).get('producto');
  const productoPreseleccionado = idPreseleccionado
    ? productosActivosCache.find((p) => p.id_producto === Number(idPreseleccionado))
    : null;

  if (productoPreseleccionado) {
    await seleccionarProducto(productoPreseleccionado);
    return;
  }

  cargarKardex(1);
}

async function cargarProductosActivos() {
  try {
    const respuesta = await apiFetch('/admin/productos?activo=true');
    const cuerpo = await respuesta.json();
    productosActivosCache = (cuerpo.success && cuerpo.data) || [];
  } catch (error) {
    mostrarToast('No se pudieron cargar los productos.', 'error');
  }
}

async function cargarMarcas() {
  try {
    const respuesta = await apiFetch('/admin/marcas');
    const cuerpo = await respuesta.json();
    marcasCache = (cuerpo.success && cuerpo.data) || [];
    llenarSelect(document.getElementById('kardex-filtro-marca'), marcasCache, 'id_marca', 'nombre', 'Todas las marcas');
  } catch (error) {
    mostrarToast('No se pudieron cargar las marcas.', 'error');
  }
}

function filtrarProductosDropdown() {
  const contenedor = document.getElementById('kardex-resultados-producto');
  const texto = document.getElementById('kardex-buscador-producto').value.trim().toLowerCase();

  const coincidencias = texto
    ? productosActivosCache.filter(
      (p) => p.nombre.toLowerCase().includes(texto) || p.sku.toLowerCase().includes(texto)
    )
    : productosActivosCache;

  if (coincidencias.length === 0) {
    contenedor.innerHTML = '<div class="admin-dropdown-item">Sin resultados.</div>';
  } else {
    contenedor.innerHTML = coincidencias.slice(0, 20).map((producto) => `
      <div class="admin-dropdown-item" role="option" data-id="${escaparHtml(producto.id_producto)}">
        <div class="nombre">${escaparHtml(producto.nombre)}</div>
        <div class="meta">${escaparHtml(producto.sku)}</div>
      </div>
    `).join('');

    contenedor.querySelectorAll('[data-id]').forEach((item) => {
      item.addEventListener('click', () => {
        const producto = productosActivosCache.find((p) => p.id_producto === Number(item.dataset.id));
        if (producto) seleccionarProducto(producto);
        contenedor.classList.remove('show');
        document.getElementById('kardex-buscador-producto').value = '';
      });
    });
  }

  contenedor.classList.add('show');
}

async function seleccionarProducto(producto) {
  productoSeleccionado = producto;
  document.getElementById('kardex-producto-chip-texto').textContent = `${producto.nombre} (${producto.sku})`;
  document.getElementById('kardex-producto-chip').style.display = '';
  await cargarLotesDelProducto(producto.id_producto);
  await cargarKardex(1);
}

function quitarProductoSeleccionado() {
  productoSeleccionado = null;
  document.getElementById('kardex-producto-chip').style.display = 'none';

  const selectLote = document.getElementById('kardex-filtro-lote');
  llenarSelect(selectLote, [], 'id_lote', 'codigo_lote', 'Lote: primero elige un producto');
  selectLote.disabled = true;

  cargarKardex(1);
}

async function cargarLotesDelProducto(idProducto) {
  const selectLote = document.getElementById('kardex-filtro-lote');
  try {
    const respuesta = await apiFetch(`/admin/productos/${idProducto}/lotes`);
    const cuerpo = await respuesta.json();
    const lotes = (cuerpo.success && cuerpo.data) || [];
    llenarSelect(selectLote, lotes, 'id_lote', 'codigo_lote', 'Todos los lotes');
    selectLote.disabled = false;
  } catch (error) {
    mostrarToast('No se pudieron cargar los lotes del producto.', 'error');
  }
}

function limpiarFiltros() {
  productoSeleccionado = null;
  document.getElementById('kardex-buscador-producto').value = '';
  document.getElementById('kardex-producto-chip').style.display = 'none';
  document.getElementById('kardex-filtro-marca').value = '';

  const selectLote = document.getElementById('kardex-filtro-lote');
  llenarSelect(selectLote, [], 'id_lote', 'codigo_lote', 'Lote: primero elige un producto');
  selectLote.disabled = true;

  document.getElementById('kardex-filtro-tipo').value = '';
  document.getElementById('kardex-filtro-desde').value = '';
  document.getElementById('kardex-filtro-hasta').value = '';

  cargarKardex(1);
}

/** Filtros compartidos por el listado paginado y la exportación (esta última no pagina). */
function construirParametrosFiltros() {
  const parametros = new URLSearchParams();
  if (productoSeleccionado) parametros.set('id_producto', productoSeleccionado.id_producto);

  const idMarca = document.getElementById('kardex-filtro-marca').value;
  if (idMarca) parametros.set('id_marca', idMarca);

  const idLote = document.getElementById('kardex-filtro-lote').value;
  if (idLote) parametros.set('id_lote', idLote);

  const tipo = document.getElementById('kardex-filtro-tipo').value;
  if (tipo) parametros.set('tipo', tipo);

  const desde = document.getElementById('kardex-filtro-desde').value;
  if (desde) parametros.set('fecha_desde', desde);

  const hasta = document.getElementById('kardex-filtro-hasta').value;
  if (hasta) parametros.set('fecha_hasta', hasta);

  return parametros;
}

/**
 * Con un producto filtrado, la tarjeta resumen ya lo nombra, así que la
 * columna "Producto" sobra y se oculta para que la tabla quepa sin scroll
 * horizontal a 1440px (fix E2E: era 74px más ancha que su contenedor y
 * recortaba la columna "Usuario"). Sin filtro, la columna vuelve a
 * mostrarse porque hace falta para distinguir movimientos de productos
 * distintos.
 */
function actualizarVisibilidadColumnaProducto() {
  const tabla = document.getElementById('kardex-tabla');
  if (tabla) tabla.classList.toggle('kardex-producto-oculto', Boolean(productoSeleccionado));
}

async function cargarKardex(pagina) {
  actualizarVisibilidadColumnaProducto();
  const miSecuencia = ++secuenciaKardex;
  const tbody = document.getElementById('tabla-kardex');
  tbody.innerHTML = '<tr><td colspan="12" class="admin-empty">Cargando…</td></tr>';

  const parametros = construirParametrosFiltros();
  parametros.set('pagina', pagina);
  parametros.set('por_pagina', KARDEX_POR_PAGINA);

  try {
    const respuesta = await apiFetch(`/admin/kardex?${parametros.toString()}`);
    const cuerpo = await respuesta.json();
    if (miSecuencia !== secuenciaKardex) return; // un filtro mas nuevo ya disparo otra peticion

    if (!respuesta.ok || !cuerpo.success) {
      tbody.innerHTML = `<tr><td colspan="12" class="admin-empty">${escaparHtml(cuerpo.mensaje || 'No se pudo cargar el kardex.')}</td></tr>`;
      ocultarResumen();
      return;
    }

    kardexCache = cuerpo.data;
    renderizarKardex(cuerpo.paginacion);
    actualizarResumen(cuerpo.paginacion);
  } catch (error) {
    if (miSecuencia !== secuenciaKardex) return;
    tbody.innerHTML = '<tr><td colspan="12" class="admin-empty">No pudimos conectar con el servidor.</td></tr>';
    ocultarResumen();
  }
}

/**
 * Tarjetas de stock actual/costo promedio/saldo valorizado, solo cuando hay
 * un producto filtrado. Se toman del movimiento mas reciente (primera fila
 * de la pagina 1, porque el backend ordena descendente por fecha); en
 * cualquier otra pagina se ocultan para no mostrar un saldo que no
 * corresponde al estado actual del producto.
 */
function actualizarResumen(paginacion) {
  if (!productoSeleccionado || paginacion.pagina !== 1 || kardexCache.length === 0) {
    ocultarResumen();
    return;
  }

  const ultimoMovimiento = kardexCache[0];
  document.getElementById('kardex-resumen-stock').textContent = ultimoMovimiento.stock_nuevo;
  document.getElementById('kardex-resumen-costo-promedio').textContent = formatearMoneda(ultimoMovimiento.costo_promedio);
  document.getElementById('kardex-resumen-saldo-valorizado').textContent = formatearMonedaOGuion(ultimoMovimiento.saldo_valorizado);
  document.getElementById('kardex-resumen').style.display = '';
}

function ocultarResumen() {
  document.getElementById('kardex-resumen').style.display = 'none';
}

function renderizarKardex(paginacion) {
  const tbody = document.getElementById('tabla-kardex');
  document.getElementById('contador-kardex').textContent =
    paginacion.total + (paginacion.total === 1 ? ' movimiento' : ' movimientos');

  if (kardexCache.length === 0) {
    tbody.innerHTML = '<tr><td colspan="12" class="admin-empty"><i aria-hidden="true" class="ti ti-mood-empty"></i>No hay movimientos con estos filtros.</td></tr>';
  } else {
    tbody.innerHTML = kardexCache.map((movimiento) => {
      // Mismo criterio que `_fila_exportacion` en app/api/admin/kardex.py:
      // Entrada, o Ajuste con cantidad positiva, va a la columna Entrada;
      // el resto (Salida, o Ajuste negativo) va a la columna Salida.
      const cantidad = Number(movimiento.cantidad);
      const esEntrada = movimiento.tipo_movimiento === 'Entrada' || (movimiento.tipo_movimiento === 'Ajuste' && cantidad > 0);
      const cantidadAbsoluta = Math.abs(cantidad);

      return `
      <tr>
        <td>${escaparHtml((movimiento.fecha_movimiento || '').replace('T', ' ').slice(0, 16))}</td>
        <td class="kardex-col-producto">
          <div class="admin-cell-title">${escaparHtml(movimiento.producto_nombre || '—')}</div>
          <div class="admin-cell-sub">${escaparHtml(movimiento.producto_sku || '—')}</div>
        </td>
        <td>${escaparHtml(movimiento.lote_codigo || '—')}</td>
        <td>${badgeTipoMovimiento(movimiento.tipo_movimiento)}</td>
        <td>${escaparHtml(movimiento.motivo || '—')}</td>
        <td class="kardex-celda-num" style="text-align:right;">${esEntrada ? escaparHtml(cantidadAbsoluta) : '—'}</td>
        <td class="kardex-celda-num" style="text-align:right;">${!esEntrada ? escaparHtml(cantidadAbsoluta) : '—'}</td>
        <td class="kardex-celda-num" style="text-align:right;">${formatearMonedaOGuion(movimiento.costo_unitario)}</td>
        <td class="kardex-celda-num" style="text-align:right;">${formatearMonedaOGuion(movimiento.costo_total)}</td>
        <td class="kardex-celda-num" style="text-align:right;">${escaparHtml(movimiento.stock_nuevo)}</td>
        <td class="kardex-celda-num" style="text-align:right;">${formatearMonedaOGuion(movimiento.saldo_valorizado)}</td>
        <td>${escaparHtml(movimiento.usuario_nombre || '—')}</td>
      </tr>
    `;
    }).join('');
  }

  renderizarPaginacionKardex(paginacion);
}

function badgeTipoMovimiento(tipo) {
  if (tipo === 'Entrada') return '<span class="admin-badge admin-badge-success"><i aria-hidden="true" class="ti ti-arrow-down"></i>Entrada</span>';
  if (tipo === 'Salida') return '<span class="admin-badge admin-badge-danger"><i aria-hidden="true" class="ti ti-arrow-up"></i>Salida</span>';
  return '<span class="admin-badge admin-badge-neutral"><i aria-hidden="true" class="ti ti-adjustments"></i>Ajuste</span>';
}

function renderizarPaginacionKardex(paginacion) {
  const contenedor = document.getElementById('paginacion-kardex');
  if (paginacion.total === 0) {
    contenedor.innerHTML = '';
    return;
  }

  contenedor.innerHTML = `
    <span>Página ${paginacion.pagina} de ${paginacion.total_paginas || 1}</span>
    <button type="button" id="kardex-anterior" ${paginacion.pagina <= 1 ? 'disabled' : ''}>Anterior</button>
    <button type="button" id="kardex-siguiente" ${paginacion.pagina >= paginacion.total_paginas ? 'disabled' : ''}>Siguiente</button>
  `;

  const botonAnterior = document.getElementById('kardex-anterior');
  const botonSiguiente = document.getElementById('kardex-siguiente');
  if (botonAnterior) botonAnterior.addEventListener('click', () => cargarKardex(paginacion.pagina - 1));
  if (botonSiguiente) botonSiguiente.addEventListener('click', () => cargarKardex(paginacion.pagina + 1));
}

/**
 * Descarga el .xlsx con los filtros actuales. El JWT va por header (no por
 * query string), así que no se puede usar un enlace <a href> directo: se pide
 * con fetch, se arma un blob y se dispara la descarga con un <a download>
 * temporal (mismo patrón que cualquier descarga autenticada en SPA).
 */
async function exportarKardex() {
  try {
    const parametros = construirParametrosFiltros();
    const respuesta = await apiFetch(`/admin/kardex/exportar?${parametros.toString()}`);

    if (!respuesta.ok) {
      let mensaje = 'No se pudo exportar el kardex.';
      try {
        const cuerpo = await respuesta.json();
        mensaje = cuerpo.mensaje || mensaje;
      } catch (error) {
        // La respuesta de error no vino en JSON; se usa el mensaje por defecto.
      }
      mostrarToast(mensaje, 'error');
      return;
    }

    const blob = await respuesta.blob();
    // El backend no expone Content-Disposition vía CORS (Access-Control-Expose-Headers),
    // así que en la práctica casi siempre se cae al nombre por defecto; se
    // intenta leerlo de todos modos por si el navegador sí lo deja pasar.
    const nombreArchivo = extraerNombreArchivo(respuesta.headers.get('Content-Disposition'))
      || `kardex-${new Date().toISOString().slice(0, 10)}.xlsx`;

    const url = window.URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    mostrarToast('No pudimos conectar con el servidor.', 'error');
  }
}

function extraerNombreArchivo(contentDisposition) {
  if (!contentDisposition) return null;
  const coincidencia = /filename="?([^";]+)"?/.exec(contentDisposition);
  return coincidencia ? coincidencia[1] : null;
}
