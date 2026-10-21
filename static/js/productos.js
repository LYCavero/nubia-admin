/**
 * Pantalla de productos (HU03). Patrón B: toda la data se pide a la API de
 * administración vía apiFetch (api.js). Contrato verificado contra el
 * backend (rama feat/admin-catalog-api, app/api/admin/productos.py,
 * marcas.py, categorias.py): {success, mensaje?, data?}.
 *
 * `stock_actual` no se edita desde este formulario: el backend lo rechaza
 * implícitamente (PUT /admin/productos no lo acepta como campo editable),
 * así que el campo se muestra de solo lectura con una nota.
 *
 * Imagen del producto (S2 ampliación, HU03): el navegador nunca sube
 * directo a Cloudinary. `POST /admin/productos/imagen` (multipart, campo
 * `imagen`) recibe el archivo, lo valida y devuelve `{url, ruta, public_id}`;
 * `ruta` es la que se manda en el `imagen` del producto (lo único que el
 * backend guarda), y `url` solo se usa para la vista previa. Si la subida
 * falla, el modal queda abierto y el producto no se guarda (criterio de
 * HU03).
 *
 * El backend arma la URL pública en un único lugar
 * (`app/services/imagenes.py:url_publica_imagen`, Sprint 2 ampliación T6) y
 * la expone como `imagen_url` en cada producto; este frontend ya no resuelve
 * esa URL por su cuenta, solo la consume para miniaturas y vista previa.
 */

let productosCache = [];
let categoriasCache = [];
let marcasCache = [];
let productoEditandoId = null;
let archivoImagenSeleccionado = null;
// Valor que se envía como `imagen` del producto: una ruta de Cloudinary
// (`nubia/productos/...`), un nombre de archivo legacy, o `null`. Nunca una
// URL de vista previa.
let imagenProductoValor = null;
// Número de secuencia de la última petición de cargarProductos() disparada.
// Si el usuario escribe en el buscador o cambia un filtro antes de que
// responda una llamada anterior más lenta, esa respuesta llega "vieja" y no
// debe pisar el resultado del filtro más nuevo (S2-T9).
let secuenciaProductos = 0;

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-nuevo-producto').addEventListener('click', abrirModalCrearProducto);
  document.getElementById('form-producto').addEventListener('submit', guardarProducto);
  document.getElementById('producto-modal-cancelar').addEventListener('click', () => ocultarModal('modal-producto'));
  document.getElementById('producto-imagen-archivo').addEventListener('change', manejarSeleccionImagen);
  document.getElementById('producto-imagen-quitar').addEventListener('click', quitarImagenProducto);

  document.getElementById('filtro-busqueda').addEventListener('input', debounce(cargarProductos, 350));
  document.getElementById('filtro-categoria').addEventListener('change', cargarProductos);
  document.getElementById('filtro-marca').addEventListener('change', cargarProductos);
  document.getElementById('filtro-estado').addEventListener('change', cargarProductos);

  // Defecto #2 (S2-T10): no pedir datos mientras el rol todavia no se sabe
  // permitido para este modulo (ver shell.js). Los listeners de arriba se
  // registran igual, sin esperar: son gratis y `mostrarSinAcceso()` ya
  // reemplaza este contenido si el modulo termina prohibido.
  accesoPermitido.then((permitido) => {
    if (!permitido) return;
    cargarCategoriasYMarcas();
    cargarProductos();
  });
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
  tbody.innerHTML = '<tr><td colspan="8" class="admin-empty">Cargando…</td></tr>';
  const secuenciaActual = ++secuenciaProductos;

  try {
    const respuesta = await apiFetch(`/admin/productos${construirQueryProductos()}`);
    const cuerpo = await respuesta.json();

    // Llegó una respuesta más nueva mientras esta estaba en vuelo: se ignora
    // esta, ya obsoleta, para no pisar el filtro actual con datos viejos.
    if (secuenciaActual !== secuenciaProductos) return;

    if (!respuesta.ok || !cuerpo.success) {
      tbody.innerHTML = `<tr><td colspan="8" class="admin-empty">${escaparHtml(cuerpo.mensaje || 'No se pudieron cargar los productos.')}</td></tr>`;
      return;
    }

    productosCache = cuerpo.data;
    renderizarTablaProductos();
  } catch (error) {
    if (secuenciaActual !== secuenciaProductos) return;
    tbody.innerHTML = '<tr><td colspan="8" class="admin-empty">No pudimos conectar con el servidor.</td></tr>';
  }
}

/** Actualiza las tarjetas de resumen a partir de la lista actualmente cargada (ya filtrada por el servidor). */
function actualizarStatsProductos() {
  document.getElementById('stat-total').textContent = productosCache.length;
  document.getElementById('stat-activos').textContent = productosCache.filter((p) => p.activo).length;
  document.getElementById('stat-inactivos').textContent = productosCache.filter((p) => !p.activo).length;
  document.getElementById('stat-bajo-stock').textContent =
    productosCache.filter((p) => Number(p.stock_actual) <= Number(p.stock_minimo)).length;
  document.getElementById('contador-productos').textContent =
    productosCache.length + (productosCache.length === 1 ? ' resultado' : ' resultados');
}

function renderizarTablaProductos() {
  const tbody = document.getElementById('tabla-productos');
  actualizarStatsProductos();

  if (productosCache.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="admin-empty"><i aria-hidden="true" class="ti ti-mood-empty"></i>No se encontraron productos.</td></tr>';
    return;
  }

  tbody.innerHTML = productosCache.map((producto) => {
    const bajoStock = Number(producto.stock_actual) <= Number(producto.stock_minimo);
    return `
    <tr>
      <td>${celdaMiniatura(producto)}</td>
      <td>
        <div class="admin-cell-title">${escaparHtml(producto.nombre)}</div>
        <div class="admin-cell-sub">${escaparHtml(producto.sku)}</div>
      </td>
      <td>${escaparHtml(producto.categoria || '—')}</td>
      <td>${escaparHtml(producto.marca || '—')}</td>
      <td>S/ ${Number(producto.precio_venta).toFixed(2)}</td>
      <td>
        ${escaparHtml(producto.stock_actual)} / ${escaparHtml(producto.stock_minimo)}
        ${bajoStock ? '<span class="admin-badge admin-badge-warning"><i aria-hidden="true" class="ti ti-alert-triangle"></i>Bajo</span>' : ''}
      </td>
      <td>${badgeEstado(producto.activo)}</td>
      <td>
        <div class="admin-actions-cell">
          <button type="button" class="admin-icon-btn admin-icon-btn-edit" title="Editar" data-accion="editar" data-id="${producto.id_producto}">
            <i aria-hidden="true" class="ti ti-edit"></i>
          </button>
          ${producto.activo
            ? `<button type="button" class="admin-icon-btn admin-icon-btn-delete" title="Desactivar" data-accion="desactivar" data-id="${producto.id_producto}"><i aria-hidden="true" class="ti ti-ban"></i></button>`
            : `<button type="button" class="admin-icon-btn admin-icon-btn-success" title="Reactivar" data-accion="reactivar" data-id="${producto.id_producto}"><i aria-hidden="true" class="ti ti-rotate-clockwise"></i></button>`}
        </div>
      </td>
    </tr>
  `;
  }).join('');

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

/**
 * Cloudinary permite transformaciones on-the-fly insertando un segmento en
 * la URL. Solo se aplica cuando la URL es de Cloudinary: una URL externa
 * (HU03 también acepta URLs http(s) manuales, aunque ya no se cargan desde
 * este formulario) se muestra tal cual.
 */
function aplicarTransformacionMiniatura(url) {
  if (!url || !url.includes('res.cloudinary.com')) return url;
  return url.replace('/upload/', '/upload/c_fill,w_80,h_80/');
}

function celdaMiniatura(producto) {
  if (!producto.imagen_url) {
    return '<div class="producto-miniatura producto-miniatura-vacia"><i aria-hidden="true" class="ti ti-photo"></i></div>';
  }
  const src = aplicarTransformacionMiniatura(producto.imagen_url);
  return (
    '<div class="producto-miniatura-wrap">' +
    `<img class="producto-miniatura" src="${escaparHtml(src)}" alt="${escaparHtml(producto.nombre)}" loading="lazy" ` +
    'onerror="this.style.display=\'none\'; this.nextElementSibling.style.display=\'flex\';">' +
    '<div class="producto-miniatura producto-miniatura-vacia" style="display:none;"><i aria-hidden="true" class="ti ti-photo"></i></div>' +
    '</div>'
  );
}

function validarArchivoImagen(archivo) {
  const tiposValidos = ['image/jpeg', 'image/png', 'image/webp'];
  const tamanoMaximoBytes = 5 * 1024 * 1024;

  if (!tiposValidos.includes(archivo.type)) {
    return 'La imagen debe ser JPG, PNG o WEBP.';
  }
  if (archivo.size > tamanoMaximoBytes) {
    return 'La imagen no puede superar los 5 MB.';
  }
  return null;
}

function manejarSeleccionImagen(evento) {
  const archivo = evento.target.files[0];
  if (!archivo) return;

  const mensajeError = validarArchivoImagen(archivo);
  if (mensajeError) {
    mostrarErrorFormulario('producto-form-error', mensajeError);
    evento.target.value = '';
    return;
  }

  ocultarErrorFormulario('producto-form-error');
  archivoImagenSeleccionado = archivo;
  imagenProductoValor = null;
  mostrarPrevisualizacionImagen(URL.createObjectURL(archivo));
}

function quitarImagenProducto() {
  archivoImagenSeleccionado = null;
  imagenProductoValor = null;
  document.getElementById('producto-imagen-archivo').value = '';
  ocultarPrevisualizacionImagen();
}

function mostrarPrevisualizacionImagen(src) {
  const imagenPreview = document.getElementById('producto-imagen-preview');
  // Reinicia el estado de error de una previsualización anterior (producto
  // sin la imagen local, o archivo eliminado del disco) antes de intentar
  // cargar la nueva.
  imagenPreview.style.display = '';
  document.getElementById('producto-imagen-preview-vacia').style.display = 'none';
  imagenPreview.src = src;
  document.getElementById('producto-imagen-previsualizacion').style.display = '';
}

function ocultarPrevisualizacionImagen() {
  document.getElementById('producto-imagen-previsualizacion').style.display = 'none';
  document.getElementById('producto-imagen-preview').style.display = '';
  document.getElementById('producto-imagen-preview').src = '';
  document.getElementById('producto-imagen-preview-vacia').style.display = 'none';
}

function abrirModalCrearProducto() {
  productoEditandoId = null;
  document.getElementById('modal-producto-titulo').textContent = 'Nuevo producto';
  document.getElementById('form-producto').reset();
  document.getElementById('producto-stock-actual-grupo').classList.add('d-none');
  archivoImagenSeleccionado = null;
  imagenProductoValor = null;
  ocultarPrevisualizacionImagen();
  ocultarErrorFormulario('producto-form-error');
  mostrarModal('modal-producto');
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

  archivoImagenSeleccionado = null;
  imagenProductoValor = producto.imagen || null;
  document.getElementById('producto-imagen-archivo').value = '';
  if (producto.imagen_url) {
    mostrarPrevisualizacionImagen(producto.imagen_url);
  } else {
    ocultarPrevisualizacionImagen();
  }

  ocultarErrorFormulario('producto-form-error');
  mostrarModal('modal-producto');
}

async function guardarProducto(evento) {
  evento.preventDefault();
  ocultarErrorFormulario('producto-form-error');

  const botonGuardar = document.querySelector('#form-producto button[type="submit"]');
  const estadoImagen = document.getElementById('producto-imagen-estado');

  // Si se eligió un archivo nuevo, primero se sube a Cloudinary (vía el
  // backend) y recién con la URL resultante se guarda el producto. Si la
  // subida falla, el modal queda abierto y el producto no se guarda con
  // una imagen rota (criterio de HU03).
  if (archivoImagenSeleccionado) {
    botonGuardar.disabled = true;
    estadoImagen.textContent = 'Subiendo imagen…';
    estadoImagen.style.display = '';

    try {
      const datosImagen = new FormData();
      datosImagen.append('imagen', archivoImagenSeleccionado);
      const respuestaImagen = await apiFetch('/admin/productos/imagen', { method: 'POST', body: datosImagen });
      const resultadoImagen = await respuestaImagen.json();

      if (!respuestaImagen.ok || !resultadoImagen.success) {
        mostrarErrorFormulario('producto-form-error', resultadoImagen.mensaje || 'No se pudo subir la imagen.');
        return;
      }

      // `ruta` es lo único que se guarda en el producto; `url` (la vista
      // previa ya se mostró desde el archivo local en manejarSeleccionImagen)
      // no se usa para nada más.
      imagenProductoValor = resultadoImagen.data.ruta;
      archivoImagenSeleccionado = null;
    } catch (error) {
      mostrarErrorFormulario('producto-form-error', 'No pudimos conectar con el servidor para subir la imagen.');
      return;
    } finally {
      botonGuardar.disabled = false;
      estadoImagen.style.display = 'none';
    }
  }

  const cuerpo = {
    nombre: document.getElementById('producto-nombre').value.trim(),
    sku: document.getElementById('producto-sku').value.trim(),
    id_categoria: Number(document.getElementById('producto-categoria').value),
    id_marca: Number(document.getElementById('producto-marca').value),
    precio_venta: Number(document.getElementById('producto-precio-venta').value),
    precio_costo: Number(document.getElementById('producto-precio-costo').value || 0),
    stock_minimo: Number(document.getElementById('producto-stock-minimo').value || 0),
    descripcion: document.getElementById('producto-descripcion').value.trim() || null,
    imagen: imagenProductoValor,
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

    ocultarModal('modal-producto');
    mostrarToast(esEdicion ? 'Producto actualizado.' : 'Producto creado.');
    cargarProductos();
  } catch (error) {
    mostrarErrorFormulario('producto-form-error', 'No pudimos conectar con el servidor.');
  }
}

async function desactivarProducto(idProducto) {
  const confirmado = await confirmarAccion({
    titulo: 'Desactivar producto',
    mensaje: '¿Desactivar este producto? Dejará de mostrarse en el catálogo público.',
    textoConfirmar: 'Desactivar',
  });
  if (!confirmado) return;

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
  const confirmado = await confirmarAccion({
    titulo: 'Reactivar producto',
    mensaje: '¿Reactivar este producto?',
    textoConfirmar: 'Reactivar',
    peligroso: false,
  });
  if (!confirmado) return;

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
