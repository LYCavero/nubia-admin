/**
 * Pantalla de inventario (HU05 salidas, HU06 lotes, HU08 ajustes). Patrón B:
 * toda la data se pide a la API con apiFetch. Contrato verificado contra el
 * backend (rama feat/inventory-api):
 *
 * - GET  /admin/productos?activo=true            (app/api/admin/productos.py)
 * - GET  /admin/productos/<id>                    (app/api/admin/productos.py)
 * - GET  /admin/productos/<id>/lotes               (app/api/admin/lotes.py)
 * - POST /admin/lotes                              (app/api/admin/rutas.py)
 * - POST /admin/inventario/salidas                 (app/api/admin/inventario.py)
 * - POST /admin/inventario/ajustes                 (app/api/admin/inventario.py)
 * - GET  /admin/kardex                             (app/api/admin/kardex.py)
 *
 * El selector de producto filtra en memoria sobre la lista de productos
 * activos ya cargada (una sola llamada al entrar a la pantalla), igual que
 * las tarjetas de estadística de productos.js: no se golpea la API en cada
 * tecla.
 */

let productosActivosCache = [];
let productoSeleccionado = null;
let lotesProductoCache = [];
let kardexCache = [];
const KARDEX_POR_PAGINA = 10;
// Numero de secuencia de la ultima peticion de cargarKardex() disparada. El
// kardex tiene 4 filtros que pueden cambiar en sucesion rapida (tipo,
// producto, desde, hasta); sin esto, una respuesta anterior mas lenta puede
// llegar despues de una mas nueva y pisar el resultado del filtro actual
// (mismo defecto que S2-T9 ya corrigio en productos.js con secuenciaProductos).
let secuenciaKardex = 0;

document.addEventListener('DOMContentLoaded', () => {
  const buscador = document.getElementById('buscador-producto');
  buscador.addEventListener('input', debounce(filtrarProductosDropdown, 200));
  buscador.addEventListener('focus', filtrarProductosDropdown);
  document.addEventListener('click', (evento) => {
    const contenedor = document.getElementById('resultados-producto');
    if (contenedor && !evento.target.closest('.admin-buscador-producto')) {
      contenedor.classList.remove('show');
    }
  });

  document.getElementById('btn-abrir-ingreso').addEventListener('click', abrirModalIngreso);
  document.getElementById('btn-abrir-salida').addEventListener('click', abrirModalSalida);
  document.getElementById('btn-abrir-ajuste').addEventListener('click', abrirModalAjuste);

  document.getElementById('ingreso-modal-cancelar').addEventListener('click', () => ocultarModal('modal-ingreso'));
  document.getElementById('salida-modal-cancelar').addEventListener('click', () => ocultarModal('modal-salida'));
  document.getElementById('ajuste-modal-cancelar').addEventListener('click', () => ocultarModal('modal-ajuste'));

  document.getElementById('form-ingreso').addEventListener('submit', guardarIngreso);
  document.getElementById('form-salida').addEventListener('submit', guardarSalida);
  document.getElementById('form-ajuste').addEventListener('submit', guardarAjuste);

  document.getElementById('kardex-filtro-producto').addEventListener('change', () => cargarKardex(1));
  document.getElementById('kardex-filtro-tipo').addEventListener('change', () => cargarKardex(1));
  document.getElementById('kardex-filtro-desde').addEventListener('change', () => cargarKardex(1));
  document.getElementById('kardex-filtro-hasta').addEventListener('change', () => cargarKardex(1));

  // Defecto #2 (S2-T10): no pedir datos mientras el rol todavia no se sabe
  // permitido para este modulo (ver shell.js). Los listeners de arriba se
  // registran igual, sin esperar: son gratis y `mostrarSinAcceso()` ya
  // reemplaza este contenido si el modulo termina prohibido.
  accesoPermitido.then((permitido) => {
    if (!permitido) return;
    cargarProductosActivos();
  });
});

async function cargarProductosActivos() {
  try {
    const respuesta = await apiFetch('/admin/productos?activo=true');
    const cuerpo = await respuesta.json();
    productosActivosCache = (cuerpo.success && cuerpo.data) || [];

    llenarSelect(
      document.getElementById('kardex-filtro-producto'),
      productosActivosCache, 'id_producto', 'nombre', 'Todos los productos'
    );

    const idPreseleccionado = new URLSearchParams(window.location.search).get('producto');
    if (idPreseleccionado) {
      seleccionarProducto(Number(idPreseleccionado));
    }
  } catch (error) {
    mostrarToast('No se pudieron cargar los productos.', 'error');
  }
}

function filtrarProductosDropdown() {
  const contenedor = document.getElementById('resultados-producto');
  const texto = document.getElementById('buscador-producto').value.trim().toLowerCase();

  const coincidencias = texto
    ? productosActivosCache.filter(
      (p) => p.nombre.toLowerCase().includes(texto) || p.sku.toLowerCase().includes(texto)
    )
    : productosActivosCache;

  if (coincidencias.length === 0) {
    contenedor.innerHTML = '<div class="admin-dropdown-item">Sin resultados.</div>';
  } else {
    contenedor.innerHTML = coincidencias.slice(0, 20).map((producto) => `
      <div class="admin-dropdown-item" data-id="${escaparHtml(producto.id_producto)}">
        <div class="nombre">${escaparHtml(producto.nombre)}</div>
        <div class="meta">${escaparHtml(producto.sku)} · Stock ${escaparHtml(producto.stock_actual)}/${escaparHtml(producto.stock_minimo)}</div>
      </div>
    `).join('');

    contenedor.querySelectorAll('[data-id]').forEach((item) => {
      item.addEventListener('click', () => {
        seleccionarProducto(Number(item.dataset.id));
        contenedor.classList.remove('show');
        document.getElementById('buscador-producto').value = '';
      });
    });
  }

  contenedor.classList.add('show');
}

async function seleccionarProducto(idProducto) {
  try {
    const respuesta = await apiFetch(`/admin/productos/${idProducto}`);
    const cuerpo = await respuesta.json();

    if (!respuesta.ok || !cuerpo.success) {
      mostrarToast(cuerpo.mensaje || 'No se pudo cargar el producto.', 'error');
      return;
    }

    productoSeleccionado = cuerpo.data;
    pintarProductoSeleccionado();
    document.getElementById('kardex-filtro-producto').value = String(idProducto);
    await Promise.all([cargarLotes(), cargarKardex(1)]);
  } catch (error) {
    mostrarToast('No pudimos conectar con el servidor.', 'error');
  }
}

function pintarProductoSeleccionado() {
  document.getElementById('tarjeta-producto-seleccionado').style.display = '';
  document.getElementById('stats-inventario').style.display = '';
  document.getElementById('tarjeta-lotes').style.display = '';
  document.getElementById('tarjeta-kardex').style.display = '';

  document.getElementById('producto-seleccionado-nombre').textContent = productoSeleccionado.nombre;
  document.getElementById('producto-seleccionado-sku').textContent = productoSeleccionado.sku;
  document.getElementById('producto-seleccionado-stock').textContent =
    `${productoSeleccionado.stock_actual} / ${productoSeleccionado.stock_minimo}`;
  document.getElementById('stat-stock-actual').textContent = productoSeleccionado.stock_actual;
}

async function cargarLotes() {
  if (!productoSeleccionado) return;
  const tbody = document.getElementById('tabla-lotes');
  tbody.innerHTML = '<tr><td colspan="6" class="admin-empty">Cargando…</td></tr>';

  try {
    const respuesta = await apiFetch(`/admin/productos/${productoSeleccionado.id_producto}/lotes`);
    const cuerpo = await respuesta.json();

    if (!respuesta.ok || !cuerpo.success) {
      tbody.innerHTML = `<tr><td colspan="6" class="admin-empty">${escaparHtml(cuerpo.mensaje || 'No se pudieron cargar los lotes.')}</td></tr>`;
      return;
    }

    lotesProductoCache = cuerpo.data;
    renderizarLotes();
    llenarSelectLotesAjuste();
  } catch (error) {
    tbody.innerHTML = '<tr><td colspan="6" class="admin-empty">No pudimos conectar con el servidor.</td></tr>';
  }
}

function renderizarLotes() {
  const tbody = document.getElementById('tabla-lotes');
  const activos = lotesProductoCache.filter((lote) => lote.cantidad_actual > 0).length;

  document.getElementById('stat-lotes-activos').textContent = activos;
  document.getElementById('contador-lotes').textContent =
    lotesProductoCache.length + (lotesProductoCache.length === 1 ? ' lote' : ' lotes');

  if (lotesProductoCache.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="admin-empty"><i class="ti ti-mood-empty"></i>Este producto no tiene lotes registrados.</td></tr>';
    return;
  }

  tbody.innerHTML = lotesProductoCache.map((lote) => `
    <tr>
      <td>${escaparHtml(lote.codigo_lote)}</td>
      <td>${escaparHtml(lote.fecha_ingreso)}</td>
      <td>${escaparHtml(lote.fecha_vencimiento)}</td>
      <td>${escaparHtml(lote.cantidad_inicial)}</td>
      <td>${escaparHtml(lote.cantidad_actual)}</td>
      <td>${badgeDiasParaVencer(lote.dias_para_vencer)}</td>
    </tr>
  `).join('');
}

/** Mismo criterio visual que las alertas (HU07): vencido en rojo, ≤30 días en naranja, el resto sin badge. */
function badgeDiasParaVencer(dias) {
  if (dias < 0) {
    return '<span class="admin-badge admin-badge-danger"><i class="ti ti-alert-circle"></i>Vencido</span>';
  }
  if (dias <= 30) {
    return `<span class="admin-badge admin-badge-warning"><i class="ti ti-clock"></i>${escaparHtml(dias)} días</span>`;
  }
  return `<span class="admin-badge admin-badge-neutral">${escaparHtml(dias)} días</span>`;
}

function llenarSelectLotesAjuste() {
  const lotesConStock = lotesProductoCache.filter((lote) => lote.cantidad_actual > 0);
  llenarSelect(document.getElementById('ajuste-lote'), lotesConStock, 'id_lote', 'codigo_lote', 'Sin lote específico');
}

function construirQueryKardex(pagina) {
  const parametros = new URLSearchParams();
  const idProducto = document.getElementById('kardex-filtro-producto').value;
  const tipo = document.getElementById('kardex-filtro-tipo').value;
  const desde = document.getElementById('kardex-filtro-desde').value;
  const hasta = document.getElementById('kardex-filtro-hasta').value;

  if (idProducto) parametros.set('id_producto', idProducto);
  if (tipo) parametros.set('tipo', tipo);
  if (desde) parametros.set('fecha_desde', desde);
  if (hasta) parametros.set('fecha_hasta', hasta);
  parametros.set('pagina', pagina);
  parametros.set('por_pagina', KARDEX_POR_PAGINA);

  return `?${parametros.toString()}`;
}

async function cargarKardex(pagina) {
  if (!productoSeleccionado) return;
  const miSecuencia = ++secuenciaKardex;
  const tbody = document.getElementById('tabla-kardex');
  tbody.innerHTML = '<tr><td colspan="8" class="admin-empty">Cargando…</td></tr>';

  try {
    const respuesta = await apiFetch(`/admin/kardex${construirQueryKardex(pagina)}`);
    const cuerpo = await respuesta.json();
    if (miSecuencia !== secuenciaKardex) return; // un filtro mas nuevo ya disparo otra peticion

    if (!respuesta.ok || !cuerpo.success) {
      tbody.innerHTML = `<tr><td colspan="8" class="admin-empty">${escaparHtml(cuerpo.mensaje || 'No se pudo cargar el kardex.')}</td></tr>`;
      return;
    }

    kardexCache = cuerpo.data;
    renderizarKardex(cuerpo.paginacion);
  } catch (error) {
    if (miSecuencia !== secuenciaKardex) return;
    tbody.innerHTML = '<tr><td colspan="8" class="admin-empty">No pudimos conectar con el servidor.</td></tr>';
  }
}

function renderizarKardex(paginacion) {
  const tbody = document.getElementById('tabla-kardex');
  document.getElementById('contador-kardex').textContent =
    paginacion.total + (paginacion.total === 1 ? ' movimiento' : ' movimientos');

  // "Movimientos hoy" se calcula sobre la página de kardex ya cargada (no
  // con una llamada aparte), igual que el resto de tarjetas del panel: es
  // exacto mientras los movimientos de hoy entren en una página, que es el
  // caso normal para un negocio de este tamaño.
  const hoyIso = new Date().toISOString().slice(0, 10);
  const movimientosHoy = kardexCache.filter((m) => (m.fecha_movimiento || '').slice(0, 10) === hoyIso).length;
  document.getElementById('stat-movimientos-hoy').textContent = movimientosHoy;

  if (kardexCache.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="admin-empty"><i class="ti ti-mood-empty"></i>No hay movimientos con estos filtros.</td></tr>';
  } else {
    tbody.innerHTML = kardexCache.map((movimiento) => `
      <tr>
        <td>${escaparHtml((movimiento.fecha_movimiento || '').replace('T', ' ').slice(0, 16))}</td>
        <td>
          <div class="admin-cell-title">${escaparHtml(movimiento.producto_nombre || '—')}</div>
          <div class="admin-cell-sub">${escaparHtml(movimiento.producto_sku || '—')}</div>
        </td>
        <td>${escaparHtml(movimiento.lote_codigo || '—')}</td>
        <td>${badgeTipoMovimiento(movimiento.tipo_movimiento)}</td>
        <td>${formatearCantidadKardex(movimiento)}</td>
        <td>${escaparHtml(movimiento.stock_anterior)} → ${escaparHtml(movimiento.stock_nuevo)}</td>
        <td>${escaparHtml(movimiento.motivo || '—')}</td>
        <td>${escaparHtml(movimiento.usuario_nombre || '—')}</td>
      </tr>
    `).join('');
  }

  renderizarPaginacionKardex(paginacion);
}

function badgeTipoMovimiento(tipo) {
  if (tipo === 'Entrada') return '<span class="admin-badge admin-badge-success"><i class="ti ti-arrow-down"></i>Entrada</span>';
  if (tipo === 'Salida') return '<span class="admin-badge admin-badge-danger"><i class="ti ti-arrow-up"></i>Salida</span>';
  return '<span class="admin-badge admin-badge-neutral"><i class="ti ti-adjustments"></i>Ajuste</span>';
}

/**
 * Entrada/Salida guardan la magnitud (siempre positiva); Ajuste guarda el
 * delta con signo (ver docstring de app/services/inventario.py). Se
 * antepone "+" solo para un ajuste positivo, sin inventar un signo que el
 * backend no puso.
 */
function formatearCantidadKardex(movimiento) {
  const cantidad = Number(movimiento.cantidad);
  const signo = movimiento.tipo_movimiento === 'Ajuste' && cantidad > 0 ? '+' : '';
  return escaparHtml(`${signo}${cantidad}`);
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

function abrirModalIngreso() {
  document.getElementById('form-ingreso').reset();
  ocultarErrorFormulario('ingreso-form-error');
  document.getElementById('ingreso-producto-nombre').textContent =
    `${productoSeleccionado.nombre} (${productoSeleccionado.sku})`;
  mostrarModal('modal-ingreso');
}

async function guardarIngreso(evento) {
  evento.preventDefault();
  ocultarErrorFormulario('ingreso-form-error');

  const cuerpo = {
    id_producto: productoSeleccionado.id_producto,
    codigo_lote: document.getElementById('ingreso-codigo-lote').value.trim(),
    cantidad: Number(document.getElementById('ingreso-cantidad').value),
    fecha_vencimiento: document.getElementById('ingreso-vencimiento').value,
  };

  try {
    const respuesta = await apiFetch('/admin/lotes', { method: 'POST', body: JSON.stringify(cuerpo) });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarErrorFormulario('ingreso-form-error', resultado.mensaje || 'No se pudo registrar el ingreso.');
      return;
    }

    ocultarModal('modal-ingreso');
    mostrarToast('Ingreso registrado.');
    await refrescarProductoActual();
  } catch (error) {
    mostrarErrorFormulario('ingreso-form-error', 'No pudimos conectar con el servidor.');
  }
}

function abrirModalSalida() {
  document.getElementById('form-salida').reset();
  ocultarErrorFormulario('salida-form-error');
  document.getElementById('salida-producto-nombre').textContent =
    `${productoSeleccionado.nombre} (${productoSeleccionado.sku}) · Stock actual: ${productoSeleccionado.stock_actual}`;
  mostrarModal('modal-salida');
}

async function guardarSalida(evento) {
  evento.preventDefault();
  ocultarErrorFormulario('salida-form-error');

  const cuerpo = {
    id_producto: productoSeleccionado.id_producto,
    cantidad: Number(document.getElementById('salida-cantidad').value),
    motivo: document.getElementById('salida-motivo').value.trim(),
  };

  try {
    const respuesta = await apiFetch('/admin/inventario/salidas', { method: 'POST', body: JSON.stringify(cuerpo) });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarErrorFormulario('salida-form-error', resultado.mensaje || 'No se pudo registrar la salida.');
      return;
    }

    ocultarModal('modal-salida');
    mostrarToast('Salida registrada.');
    await refrescarProductoActual();
  } catch (error) {
    mostrarErrorFormulario('salida-form-error', 'No pudimos conectar con el servidor.');
  }
}

function abrirModalAjuste() {
  document.getElementById('form-ajuste').reset();
  ocultarErrorFormulario('ajuste-form-error');
  document.getElementById('ajuste-producto-nombre').textContent =
    `${productoSeleccionado.nombre} (${productoSeleccionado.sku}) · Stock actual: ${productoSeleccionado.stock_actual}`;
  llenarSelectLotesAjuste();
  mostrarModal('modal-ajuste');
}

async function guardarAjuste(evento) {
  evento.preventDefault();
  ocultarErrorFormulario('ajuste-form-error');

  const idLote = document.getElementById('ajuste-lote').value;
  const cuerpo = {
    id_producto: productoSeleccionado.id_producto,
    cantidad: Number(document.getElementById('ajuste-cantidad').value),
    motivo: document.getElementById('ajuste-motivo').value.trim(),
    id_lote: idLote ? Number(idLote) : null,
  };

  try {
    const respuesta = await apiFetch('/admin/inventario/ajustes', { method: 'POST', body: JSON.stringify(cuerpo) });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarErrorFormulario('ajuste-form-error', resultado.mensaje || 'No se pudo registrar el ajuste.');
      return;
    }

    ocultarModal('modal-ajuste');
    mostrarToast('Ajuste registrado.');
    await refrescarProductoActual();
  } catch (error) {
    mostrarErrorFormulario('ajuste-form-error', 'No pudimos conectar con el servidor.');
  }
}

/** Vuelve a pedir el producto (stock actualizado), sus lotes y su kardex tras cualquier movimiento. */
async function refrescarProductoActual() {
  if (!productoSeleccionado) return;
  await seleccionarProducto(productoSeleccionado.id_producto);
}
