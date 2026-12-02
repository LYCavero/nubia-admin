/**
 * Pantalla de alertas (HU07): productos bajo su stock mínimo y lotes por
 * vencer, dentro de una ventana de días configurable (30 por defecto).
 * Patrón B: un único endpoint, GET /admin/alertas?dias=N (rama
 * feat/inventory-api, app/api/admin/alertas.py), que ya devuelve ambas
 * listas ordenadas (lotes por fecha de vencimiento ascendente, así que los
 * vencidos quedan primero de forma natural).
 *
 * Cada fila enlaza a /inventario?producto=<id>, que preselecciona el
 * producto (ver static/js/inventario.js).
 */

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('filtro-dias').addEventListener('input', debounce(cargarAlertas, 400));

  // Defecto #2 (S2-T10): no pedir datos mientras el rol todavia no se sabe
  // permitido para este modulo (ver shell.js). El listener de arriba se
  // registra igual, sin esperar: es gratis y `mostrarSinAcceso()` ya
  // reemplaza este contenido si el modulo termina prohibido.
  accesoPermitido.then((permitido) => {
    if (!permitido) return;
    cargarAlertas();
  });
});

async function cargarAlertas() {
  const diasIngresados = Number(document.getElementById('filtro-dias').value);
  const dias = Number.isInteger(diasIngresados) && diasIngresados >= 1 && diasIngresados <= 365 ? diasIngresados : 30;

  const tbodyStock = document.getElementById('tabla-stock-bajo');
  const tbodyVencer = document.getElementById('tabla-por-vencer');
  tbodyStock.innerHTML = '<tr><td colspan="4" class="admin-empty">Cargando…</td></tr>';
  tbodyVencer.innerHTML = '<tr><td colspan="6" class="admin-empty">Cargando…</td></tr>';

  try {
    const respuesta = await apiFetch(`/admin/alertas?dias=${dias}`);
    const cuerpo = await respuesta.json();

    if (!respuesta.ok || !cuerpo.success) {
      const mensaje = escaparHtml(cuerpo.mensaje || 'No se pudieron cargar las alertas.');
      tbodyStock.innerHTML = `<tr><td colspan="4" class="admin-empty">${mensaje}</td></tr>`;
      tbodyVencer.innerHTML = `<tr><td colspan="6" class="admin-empty">${mensaje}</td></tr>`;
      return;
    }

    pintarStockBajo(cuerpo.data.stock_bajo);
    pintarPorVencer(cuerpo.data.por_vencer);
  } catch (error) {
    tbodyStock.innerHTML = '<tr><td colspan="4" class="admin-empty">No pudimos conectar con el servidor.</td></tr>';
    tbodyVencer.innerHTML = '<tr><td colspan="6" class="admin-empty">No pudimos conectar con el servidor.</td></tr>';
  }
}

function pintarStockBajo(stockBajo) {
  document.getElementById('stat-stock-bajo').textContent = stockBajo.total;
  document.getElementById('contador-stock-bajo').textContent =
    stockBajo.total + (stockBajo.total === 1 ? ' producto' : ' productos');

  const tbody = document.getElementById('tabla-stock-bajo');
  if (stockBajo.productos.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="admin-empty"><i aria-hidden="true" class="ti ti-mood-empty"></i>Ningún producto está bajo su stock mínimo.</td></tr>';
    return;
  }

  tbody.innerHTML = stockBajo.productos.map((producto) => `
    <tr>
      <td>
        <div class="admin-cell-title">${escaparHtml(producto.nombre)}</div>
        <div class="admin-cell-sub">${escaparHtml(producto.sku)}</div>
      </td>
      <td>${escaparHtml(producto.stock_actual)}</td>
      <td>${escaparHtml(producto.stock_minimo)}</td>
      <td style="text-align:right;">
        <a class="admin-icon-btn admin-icon-btn-edit" title="Ver en inventario"
          href="/inventario?producto=${escaparHtml(producto.id_producto)}">
          <i aria-hidden="true" class="ti ti-arrow-right"></i>
        </a>
      </td>
    </tr>
  `).join('');
}

function pintarPorVencer(porVencer) {
  document.getElementById('stat-por-vencer').textContent = porVencer.total;
  document.getElementById('contador-por-vencer').textContent =
    porVencer.total + (porVencer.total === 1 ? ' lote' : ' lotes');

  const tbody = document.getElementById('tabla-por-vencer');
  if (porVencer.lotes.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="admin-empty"><i aria-hidden="true" class="ti ti-mood-empty"></i>No hay lotes por vencer en esta ventana.</td></tr>';
    return;
  }

  tbody.innerHTML = porVencer.lotes.map((lote) => `
    <tr>
      <td>
        <div class="admin-cell-title">${escaparHtml(lote.producto_nombre || '—')}</div>
        <div class="admin-cell-sub">${escaparHtml(lote.producto_sku || '—')}</div>
      </td>
      <td>${escaparHtml(lote.codigo_lote)}</td>
      <td>${escaparHtml(lote.fecha_vencimiento)}</td>
      <td>${escaparHtml(lote.cantidad_actual)}</td>
      <td>${badgeVencimiento(lote)}</td>
      <td style="text-align:right;">
        <a class="admin-icon-btn admin-icon-btn-edit" title="Ver en inventario"
          href="/inventario?producto=${escaparHtml(lote.id_producto)}">
          <i aria-hidden="true" class="ti ti-arrow-right"></i>
        </a>
      </td>
    </tr>
  `).join('');
}

function badgeVencimiento(lote) {
  if (lote.vencido) {
    return '<span class="admin-badge admin-badge-danger"><i aria-hidden="true" class="ti ti-alert-circle"></i>Vencido</span>';
  }
  if (lote.dias_para_vencer <= 30) {
    return `<span class="admin-badge admin-badge-warning"><i aria-hidden="true" class="ti ti-clock"></i>${escaparHtml(lote.dias_para_vencer)} días</span>`;
  }
  return `<span class="admin-badge admin-badge-neutral">${escaparHtml(lote.dias_para_vencer)} días</span>`;
}
