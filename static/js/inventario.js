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
 *
 * El selector de producto filtra en memoria sobre la lista de productos
 * activos ya cargada (una sola llamada al entrar a la pantalla), igual que
 * las tarjetas de estadística de productos.js: no se golpea la API en cada
 * tecla.
 *
 * El kardex (HU22/RF16) se movió a su propia pantalla (`/kardex`,
 * `static/js/kardex.js`, S2 ampliación); acá solo queda el enlace "Ver
 * kardex de este producto" del lado de la tarjeta de lotes.
 */

let productosActivosCache = [];
let productoSeleccionado = null;
let lotesProductoCache = [];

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
  document.getElementById('salida-cantidad').addEventListener('input', (e) => {
    document.getElementById('salida-preview').innerHTML = describirConsumoFefo(Number(e.target.value));
  });
  document.getElementById('ajuste-lote').addEventListener('change', actualizarNotaAjuste);
  document.querySelectorAll('input[name="ajuste-tipo"]').forEach((r) => r.addEventListener('change', actualizarNotaAjuste));
  document.getElementById('form-ajuste').addEventListener('submit', guardarAjuste);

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
      <div class="admin-dropdown-item" role="option" data-id="${escaparHtml(producto.id_producto)}">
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
    await cargarLotes();
  } catch (error) {
    mostrarToast('No pudimos conectar con el servidor.', 'error');
  }
}

function pintarProductoSeleccionado() {
  document.getElementById('tarjeta-producto-seleccionado').style.display = '';
  document.getElementById('stats-inventario').style.display = '';
  document.getElementById('tarjeta-lotes').style.display = '';

  document.getElementById('producto-seleccionado-nombre').textContent = productoSeleccionado.nombre;
  document.getElementById('producto-seleccionado-sku').textContent = productoSeleccionado.sku;
  document.getElementById('producto-seleccionado-stock').textContent =
    `${productoSeleccionado.stock_actual} / ${productoSeleccionado.stock_minimo}`;
  document.getElementById('stat-stock-actual').textContent = productoSeleccionado.stock_actual;

  const enlaceKardex = document.getElementById('enlace-kardex-producto');
  enlaceKardex.href = `/kardex?producto=${productoSeleccionado.id_producto}`;
  document.getElementById('link-kardex-producto').style.display = '';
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
  const conStock = lotesProductoCache.filter((lote) => lote.cantidad_actual > 0);
  const vencidos = conStock.filter((lote) => lote.dias_para_vencer < 0);

  document.getElementById('stat-lotes-activos').textContent = conStock.length - vencidos.length;
  document.getElementById('stat-lotes-vencidos').textContent = vencidos.length;
  document.getElementById('contador-lotes').textContent =
    lotesProductoCache.length + (lotesProductoCache.length === 1 ? ' lote' : ' lotes');

  if (lotesProductoCache.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="admin-empty"><i aria-hidden="true" class="ti ti-mood-empty"></i>Este producto no tiene lotes registrados.</td></tr>';
    return;
  }

  tbody.innerHTML = lotesProductoCache.map((lote) => {
    let accion = '';
    if (lote.cantidad_actual > 0) {
      const vencido = lote.dias_para_vencer < 0;
      accion = `<button type="button" class="${vencido ? 'admin-btn-primary' : 'admin-btn-secondary'} btn-baja-lote"
        data-id="${lote.id_lote}" title="Registra un ajuste que da de baja las unidades de este lote">
        ${vencido ? 'Dar de baja (vencido)' : 'Dar de baja'}</button>`;
    }
    return `
    <tr>
      <td>${escaparHtml(lote.codigo_lote)}</td>
      <td>${escaparHtml(lote.fecha_ingreso)}</td>
      <td>${escaparHtml(lote.fecha_vencimiento)}</td>
      <td>${escaparHtml(lote.cantidad_inicial)}</td>
      <td>${escaparHtml(lote.cantidad_actual)}</td>
      <td>${badgeDiasParaVencer(lote.dias_para_vencer)}</td>
      <td style="text-align:right;">${accion}</td>
    </tr>`;
  }).join('');
  tbody.querySelectorAll('.btn-baja-lote').forEach((b) =>
    b.addEventListener('click', () => abrirBajaDeLote(Number(b.dataset.id))));
}

/** Lotes con stock en el orden en que el backend los consume (FEFO: vence antes, sale antes). */
function lotesEnOrdenFefo() {
  return lotesProductoCache
    .filter((lote) => lote.cantidad_actual > 0)
    .sort((a, b) => (a.fecha_vencimiento < b.fecha_vencimiento ? -1 : a.fecha_vencimiento > b.fecha_vencimiento ? 1 : a.id_lote - b.id_lote));
}

/** Texto "Se descontará de: L-01 (2 u., vence ...)" para la cantidad indicada. */
function describirConsumoFefo(cantidad) {
  if (!cantidad || cantidad < 1) return 'Se descuenta primero del lote que vence antes.';
  let resto = cantidad;
  const partes = [];
  for (const lote of lotesEnOrdenFefo()) {
    if (resto <= 0) break;
    const toma = Math.min(resto, lote.cantidad_actual);
    const aviso = lote.dias_para_vencer < 0 ? ', VENCIDO' : '';
    partes.push(`${escaparHtml(lote.codigo_lote)}: ${toma} u. (vence ${escaparHtml(lote.fecha_vencimiento)}${aviso})`);
    resto -= toma;
  }
  if (partes.length === 0) return 'Este producto no tiene lotes con stock: se descuenta del stock general.';
  const sinLote = resto > 0 ? ` y ${resto} u. del stock sin lote` : '';
  const hayVencidos = lotesEnOrdenFefo().some((lote) => lote.dias_para_vencer < 0);
  const aviso = hayVencidos
    ? '<br><span style="color:#C1233F">Atención: este producto tiene lotes vencidos. Dalos de baja antes con el botón "Dar de baja" de la tabla, para no despachar unidades vencidas.</span>'
    : '';
  return `<strong>Se descontará de:</strong> ${partes.join(' · ')}${sinLote}.${aviso}`;
}

/** Mismo criterio visual que las alertas (HU07): vencido en rojo, ≤30 días en naranja, el resto sin badge. */
function badgeDiasParaVencer(dias) {
  if (dias < 0) {
    return '<span class="admin-badge admin-badge-danger"><i aria-hidden="true" class="ti ti-alert-circle"></i>Vencido</span>';
  }
  if (dias <= 30) {
    return `<span class="admin-badge admin-badge-warning"><i aria-hidden="true" class="ti ti-clock"></i>${escaparHtml(dias)} días</span>`;
  }
  return `<span class="admin-badge admin-badge-neutral">${escaparHtml(dias)} días</span>`;
}

function llenarSelectLotesAjuste() {
  const select = document.getElementById('ajuste-lote');
  const opciones = lotesEnOrdenFefo().map((lote) => {
    const estado = lote.dias_para_vencer < 0 ? 'vencido' : `vence ${lote.fecha_vencimiento}`;
    return `<option value="${lote.id_lote}">${escaparHtml(lote.codigo_lote)} · ${lote.cantidad_actual} u. · ${escaparHtml(estado)}</option>`;
  });
  select.innerHTML = '<option value="">Sin lote específico</option>' + opciones.join('');
}

function actualizarNotaAjuste() {
  const tipo = document.querySelector('input[name="ajuste-tipo"]:checked').value;
  const conLote = document.getElementById('ajuste-lote').value !== '';
  let nota;
  if (tipo === 'baja') {
    nota = conLote ? 'Se restan las unidades de ese lote.' : 'Si no eliges lote, se descuenta del que vence primero.';
  } else {
    nota = conLote ? 'Las unidades se suman a ese lote.' : 'Las unidades se suman al stock del producto, sin lote.';
  }
  document.getElementById('ajuste-nota-lote').textContent = nota;
}

/** Botón "Dar de baja" de la tabla de lotes: abre el ajuste con ese lote y su cantidad. */
function abrirBajaDeLote(idLote) {
  const lote = lotesProductoCache.find((l) => l.id_lote === idLote);
  if (!lote) return;
  abrirModalAjuste();
  document.querySelector('input[name="ajuste-tipo"][value="baja"]').checked = true;
  document.getElementById('ajuste-lote').value = String(idLote);
  document.getElementById('ajuste-cantidad').value = lote.cantidad_actual;
  document.getElementById('ajuste-motivo').value = lote.dias_para_vencer < 0
    ? `Baja del lote ${lote.codigo_lote}: vencido el ${lote.fecha_vencimiento}`
    : `Baja del lote ${lote.codigo_lote}: `;
  actualizarNotaAjuste();
}

function abrirModalIngreso() {
  document.getElementById('form-ingreso').reset();
  ocultarErrorFormulario('ingreso-form-error');
  document.getElementById('ingreso-producto-nombre').textContent =
    `${productoSeleccionado.nombre} (${productoSeleccionado.sku})`;
  // Se prellena con el precio de costo del producto (S2 ampliación, costeo
  // por promedio ponderado): el usuario puede ajustarlo si este lote costó
  // distinto, pero el campo nunca queda vacío.
  document.getElementById('ingreso-costo-unitario').value = Number(productoSeleccionado.precio_costo || 0).toFixed(2);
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
    costo_unitario: Number(document.getElementById('ingreso-costo-unitario').value),
  };

  try {
    const respuesta = await apiFetch('/admin/lotes', { method: 'POST', body: JSON.stringify(cuerpo) });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarErrorFormulario('ingreso-form-error', resultado.mensaje || 'No se pudo registrar el ingreso.');
      return;
    }

    ocultarModal('modal-ingreso');
    mostrarToast(`Ingreso registrado. Costo promedio: ${formatearMoneda(resultado.data.costo_promedio)}`);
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
  document.getElementById('salida-preview').innerHTML = describirConsumoFefo(0);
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
  actualizarNotaAjuste();
  mostrarModal('modal-ajuste');
}

async function guardarAjuste(evento) {
  evento.preventDefault();
  ocultarErrorFormulario('ajuste-form-error');

  const idLote = document.getElementById('ajuste-lote').value;
  const unidades = Number(document.getElementById('ajuste-cantidad').value);
  const tipo = document.querySelector('input[name="ajuste-tipo"]:checked').value;
  const cuerpo = {
    id_producto: productoSeleccionado.id_producto,
    // El backend recibe la cantidad con signo: negativa resta (baja), positiva suma (sobrante).
    cantidad: tipo === 'baja' ? -unidades : unidades,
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

/** Vuelve a pedir el producto (stock actualizado) y sus lotes tras cualquier movimiento. */
async function refrescarProductoActual() {
  if (!productoSeleccionado) return;
  await seleccionarProducto(productoSeleccionado.id_producto);
}
