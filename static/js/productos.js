/**
 * Pantalla de productos (HU03). Patrón B: toda la data se pide a la API de
 * administración vía apiFetch (api.js). Contrato verificado contra el
 * backend (rama feat/admin-catalog-api, app/api/admin/productos.py,
 * marcas.py, categorias.py): {success, mensaje?, data?}.
 *
 * `stock_actual` no se edita desde este formulario: el backend lo rechaza
 * implícitamente (PUT /admin/productos no lo acepta como campo editable),
 * así que el campo se muestra de solo lectura con una nota.
 */

let productosCache = [];
let categoriasCache = [];
let marcasCache = [];
let productoEditandoId = null;

document.addEventListener('DOMContentLoaded', () => {
  cargarCategoriasYMarcas();
  cargarProductos();

  document.getElementById('btn-nuevo-producto').addEventListener('click', abrirModalCrearProducto);
  document.getElementById('form-producto').addEventListener('submit', guardarProducto);

  document.getElementById('filtro-busqueda').addEventListener('input', debounce(cargarProductos, 350));
  document.getElementById('filtro-categoria').addEventListener('change', cargarProductos);
  document.getElementById('filtro-marca').addEventListener('change', cargarProductos);
  document.getElementById('filtro-estado').addEventListener('change', cargarProductos);
});

async function cargarCategoriasYMarcas() {
  try {
    const [respCategorias, respMarcas] = await Promise.all([
      apiFetch('/admin/categorias'),
      apiFetch('/admin/marcas'),
    ]);
    const cuerpoCategorias = await respCategorias.json();
    const cuerpoMarcas = await respMarcas.json();

    categoriasCache = (cuerpoCategorias.success && cuerpoCategorias.data) || [];
    marcasCache = (cuerpoMarcas.success && cuerpoMarcas.data) || [];

    llenarSelect(document.getElementById('filtro-categoria'), categoriasCache, 'id_categoria', 'nombre', 'Todas las categorías');
    llenarSelect(document.getElementById('filtro-marca'), marcasCache, 'id_marca', 'nombre', 'Todas las marcas');
    llenarSelect(document.getElementById('producto-categoria'), categoriasCache, 'id_categoria', 'nombre', 'Selecciona una categoría');
    llenarSelect(document.getElementById('producto-marca'), marcasCache, 'id_marca', 'nombre', 'Selecciona una marca');
  } catch (error) {
    mostrarToast('No se pudieron cargar las categorías y marcas.', 'error');
  }
}

function construirQueryProductos() {
  const parametros = new URLSearchParams();
  const q = document.getElementById('filtro-busqueda').value.trim();
  const idCategoria = document.getElementById('filtro-categoria').value;
  const idMarca = document.getElementById('filtro-marca').value;
  const activo = document.getElementById('filtro-estado').value;

  if (q) parametros.set('q', q);
  if (idCategoria) parametros.set('id_categoria', idCategoria);
  if (idMarca) parametros.set('id_marca', idMarca);
  if (activo) parametros.set('activo', activo);

  const cadena = parametros.toString();
  return cadena ? `?${cadena}` : '';
}

async function cargarProductos() {
  const tbody = document.getElementById('tabla-productos');
  tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">Cargando…</td></tr>';

  try {
    const respuesta = await apiFetch(`/admin/productos${construirQueryProductos()}`);
    const cuerpo = await respuesta.json();

    if (!respuesta.ok || !cuerpo.success) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger py-4">${escaparHtml(cuerpo.mensaje || 'No se pudieron cargar los productos.')}</td></tr>`;
      return;
    }

    productosCache = cuerpo.data;
    renderizarTablaProductos();
  } catch (error) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-danger py-4">No pudimos conectar con el servidor.</td></tr>';
  }
}

function renderizarTablaProductos() {
  const tbody = document.getElementById('tabla-productos');

  if (productosCache.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">No se encontraron productos.</td></tr>';
    return;
  }

  tbody.innerHTML = productosCache.map((producto) => `
    <tr>
      <td>
        <div class="fw-semibold">${escaparHtml(producto.nombre)}</div>
        <div class="small text-muted">${escaparHtml(producto.sku)}</div>
      </td>
      <td>${escaparHtml(producto.categoria || '—')}</td>
      <td>${escaparHtml(producto.marca || '—')}</td>
      <td>S/ ${Number(producto.precio_venta).toFixed(2)}</td>
      <td>${escaparHtml(producto.stock_actual)} / ${escaparHtml(producto.stock_minimo)}</td>
      <td>${badgeEstado(producto.activo)}</td>
      <td class="text-end">
        <div class="btn-group btn-group-sm">
          <button type="button" class="btn btn-outline-secondary" title="Editar" data-accion="editar" data-id="${producto.id_producto}">
            <i class="bi bi-pencil"></i>
          </button>
          ${producto.activo
            ? `<button type="button" class="btn btn-outline-danger" title="Desactivar" data-accion="desactivar" data-id="${producto.id_producto}"><i class="bi bi-slash-circle"></i></button>`
            : `<button type="button" class="btn btn-outline-success" title="Reactivar" data-accion="reactivar" data-id="${producto.id_producto}"><i class="bi bi-arrow-counterclockwise"></i></button>`}
        </div>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-accion="editar"]').forEach((boton) => {
    boton.addEventListener('click', () => abrirModalEditarProducto(Number(boton.dataset.id)));
  });
  tbody.querySelectorAll('[data-accion="desactivar"]').forEach((boton) => {
    boton.addEventListener('click', () => desactivarProducto(Number(boton.dataset.id)));
  });
  tbody.querySelectorAll('[data-accion="reactivar"]').forEach((boton) => {
    boton.addEventListener('click', () => reactivarProducto(Number(boton.dataset.id)));
  });
}

function abrirModalCrearProducto() {
  productoEditandoId = null;
  document.getElementById('modal-producto-titulo').textContent = 'Nuevo producto';
  document.getElementById('form-producto').reset();
  document.getElementById('producto-stock-actual-grupo').classList.add('d-none');
  ocultarErrorFormulario('producto-form-error');
  new bootstrap.Modal(document.getElementById('modal-producto')).show();
}

function abrirModalEditarProducto(idProducto) {
  const producto = productosCache.find((p) => p.id_producto === idProducto);
  if (!producto) return;

  productoEditandoId = idProducto;
  document.getElementById('modal-producto-titulo').textContent = 'Editar producto';
  document.getElementById('producto-nombre').value = producto.nombre;
  document.getElementById('producto-sku').value = producto.sku;
  document.getElementById('producto-categoria').value = producto.id_categoria || '';
  document.getElementById('producto-marca').value = producto.id_marca || '';
  document.getElementById('producto-precio-venta').value = producto.precio_venta;
  document.getElementById('producto-precio-costo').value = producto.precio_costo;
  document.getElementById('producto-stock-minimo').value = producto.stock_minimo;
  document.getElementById('producto-stock-actual').value = producto.stock_actual;
  document.getElementById('producto-stock-actual-grupo').classList.remove('d-none');
  document.getElementById('producto-descripcion').value = producto.descripcion || '';
  document.getElementById('producto-imagen').value = producto.imagen || '';
  ocultarErrorFormulario('producto-form-error');
  new bootstrap.Modal(document.getElementById('modal-producto')).show();
}

async function guardarProducto(evento) {
  evento.preventDefault();
  ocultarErrorFormulario('producto-form-error');

  const cuerpo = {
    nombre: document.getElementById('producto-nombre').value.trim(),
    sku: document.getElementById('producto-sku').value.trim(),
    id_categoria: Number(document.getElementById('producto-categoria').value),
    id_marca: Number(document.getElementById('producto-marca').value),
    precio_venta: Number(document.getElementById('producto-precio-venta').value),
    precio_costo: Number(document.getElementById('producto-precio-costo').value || 0),
    stock_minimo: Number(document.getElementById('producto-stock-minimo').value || 0),
    descripcion: document.getElementById('producto-descripcion').value.trim() || null,
    imagen: document.getElementById('producto-imagen').value.trim() || null,
  };

  const esEdicion = productoEditandoId !== null;
  const ruta = esEdicion ? `/admin/productos/${productoEditandoId}` : '/admin/productos';
  const metodo = esEdicion ? 'PUT' : 'POST';

  try {
    const respuesta = await apiFetch(ruta, { method: metodo, body: JSON.stringify(cuerpo) });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarErrorFormulario('producto-form-error', resultado.mensaje || 'No se pudo guardar el producto.');
      return;
    }

    bootstrap.Modal.getInstance(document.getElementById('modal-producto')).hide();
    mostrarToast(esEdicion ? 'Producto actualizado.' : 'Producto creado.');
    cargarProductos();
  } catch (error) {
    mostrarErrorFormulario('producto-form-error', 'No pudimos conectar con el servidor.');
  }
}

async function desactivarProducto(idProducto) {
  if (!confirm('¿Desactivar este producto? Dejará de mostrarse en el catálogo público.')) return;

  try {
    const respuesta = await apiFetch(`/admin/productos/${idProducto}`, { method: 'DELETE' });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarToast(resultado.mensaje || 'No se pudo desactivar el producto.', 'error');
      return;
    }
    mostrarToast('Producto desactivado.');
    cargarProductos();
  } catch (error) {
    mostrarToast('No pudimos conectar con el servidor.', 'error');
  }
}

async function reactivarProducto(idProducto) {
  if (!confirm('¿Reactivar este producto?')) return;

  try {
    const respuesta = await apiFetch(`/admin/productos/${idProducto}`, {
      method: 'PUT',
      body: JSON.stringify({ activo: true }),
    });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarToast(resultado.mensaje || 'No se pudo reactivar el producto.', 'error');
      return;
    }
    mostrarToast('Producto reactivado.');
    cargarProductos();
  } catch (error) {
    mostrarToast('No pudimos conectar con el servidor.', 'error');
  }
}
