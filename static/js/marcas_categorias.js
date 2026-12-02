/**
 * Pantalla de marcas y categorías (HU04). Dos pestañas con CRUD independiente
 * contra /admin/marcas y /admin/categorias. Contrato verificado contra el
 * backend (rama feat/admin-catalog-api, app/api/admin/marcas.py,
 * categorias.py): {success, mensaje?, data?}; nombre duplicado responde 409,
 * igual que intentar eliminar una marca o categoría todavía referenciada por
 * productos.
 */

let marcasCache = [];
let categoriasCache = [];
let marcaEditandoId = null;
let categoriaEditandoId = null;

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-nueva-marca').addEventListener('click', abrirModalCrearMarca);
  document.getElementById('form-marca').addEventListener('submit', guardarMarca);
  document.getElementById('marca-modal-cancelar').addEventListener('click', () => ocultarModal('modal-marca'));

  document.getElementById('btn-nueva-categoria').addEventListener('click', abrirModalCrearCategoria);
  document.getElementById('form-categoria').addEventListener('submit', guardarCategoria);
  document.getElementById('categoria-modal-cancelar').addEventListener('click', () => ocultarModal('modal-categoria'));

  // Defecto #2 (S2-T10): no pedir datos mientras el rol todavia no se sabe
  // permitido para este modulo (ver shell.js). Los listeners de arriba se
  // registran igual, sin esperar: son gratis y `mostrarSinAcceso()` ya
  // reemplaza este contenido si el modulo termina prohibido.
  accesoPermitido.then((permitido) => {
    if (!permitido) return;
    cargarMarcas();
    cargarCategorias();
  });
});

function actualizarStatsMarcasCategorias() {
  document.getElementById('stat-total-marcas').textContent = marcasCache.length;
  document.getElementById('stat-total-categorias').textContent = categoriasCache.length;
}

/* ===================== MARCAS ===================== */

async function cargarMarcas() {
  const tbody = document.getElementById('tabla-marcas');
  tbody.innerHTML = '<tr><td colspan="4" class="admin-empty">Cargando…</td></tr>';

  try {
    const respuesta = await apiFetch('/admin/marcas');
    const cuerpo = await respuesta.json();

    if (!respuesta.ok || !cuerpo.success) {
      tbody.innerHTML = `<tr><td colspan="4" class="admin-empty">${escaparHtml(cuerpo.mensaje || 'No se pudieron cargar las marcas.')}</td></tr>`;
      return;
    }

    marcasCache = cuerpo.data;
    renderizarTablaMarcas();
  } catch (error) {
    tbody.innerHTML = '<tr><td colspan="4" class="admin-empty">No pudimos conectar con el servidor.</td></tr>';
  }
}

function renderizarTablaMarcas() {
  const tbody = document.getElementById('tabla-marcas');
  actualizarStatsMarcasCategorias();
  document.getElementById('contador-marcas').textContent =
    marcasCache.length + (marcasCache.length === 1 ? ' resultado' : ' resultados');

  if (marcasCache.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="admin-empty"><i aria-hidden="true" class="ti ti-mood-empty"></i>No hay marcas registradas.</td></tr>';
    return;
  }

  tbody.innerHTML = marcasCache.map((marca) => `
    <tr>
      <td class="admin-cell-title">${escaparHtml(marca.nombre)}</td>
      <td>${escaparHtml(marca.pais_origen || '—')}</td>
      <td>${escaparHtml(marca.total_productos)}</td>
      <td>
        <div class="admin-actions-cell">
          <button type="button" class="admin-icon-btn admin-icon-btn-edit" title="Editar" data-accion="editar" data-id="${marca.id_marca}">
            <i aria-hidden="true" class="ti ti-edit"></i>
          </button>
          <button type="button" class="admin-icon-btn admin-icon-btn-delete" title="Eliminar" data-accion="eliminar" data-id="${marca.id_marca}">
            <i aria-hidden="true" class="ti ti-trash"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-accion="editar"]').forEach((boton) => {
    boton.addEventListener('click', () => abrirModalEditarMarca(Number(boton.dataset.id)));
  });
  tbody.querySelectorAll('[data-accion="eliminar"]').forEach((boton) => {
    boton.addEventListener('click', () => eliminarMarca(Number(boton.dataset.id)));
  });
}

function abrirModalCrearMarca() {
  marcaEditandoId = null;
  document.getElementById('modal-marca-titulo').textContent = 'Nueva marca';
  document.getElementById('form-marca').reset();
  ocultarErrorFormulario('marca-form-error');
  mostrarModal('modal-marca');
}

function abrirModalEditarMarca(idMarca) {
  const marca = marcasCache.find((m) => m.id_marca === idMarca);
  if (!marca) return;

  marcaEditandoId = idMarca;
  document.getElementById('modal-marca-titulo').textContent = 'Editar marca';
  document.getElementById('marca-nombre').value = marca.nombre;
  document.getElementById('marca-pais-origen').value = marca.pais_origen || '';
  ocultarErrorFormulario('marca-form-error');
  mostrarModal('modal-marca');
}

async function guardarMarca(evento) {
  evento.preventDefault();
  ocultarErrorFormulario('marca-form-error');

  const cuerpo = {
    nombre: document.getElementById('marca-nombre').value.trim(),
    pais_origen: document.getElementById('marca-pais-origen').value.trim() || null,
  };

  const esEdicion = marcaEditandoId !== null;
  const ruta = esEdicion ? `/admin/marcas/${marcaEditandoId}` : '/admin/marcas';
  const metodo = esEdicion ? 'PUT' : 'POST';

  try {
    const respuesta = await apiFetch(ruta, { method: metodo, body: JSON.stringify(cuerpo) });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarErrorFormulario('marca-form-error', resultado.mensaje || 'No se pudo guardar la marca.');
      return;
    }

    ocultarModal('modal-marca');
    mostrarToast(esEdicion ? 'Marca actualizada.' : 'Marca creada.');
    cargarMarcas();
  } catch (error) {
    mostrarErrorFormulario('marca-form-error', 'No pudimos conectar con el servidor.');
  }
}

async function eliminarMarca(idMarca) {
  const confirmado = await confirmarAccion({
    titulo: 'Eliminar marca',
    mensaje: '¿Eliminar esta marca? Esta acción no se puede deshacer.',
    textoConfirmar: 'Eliminar',
  });
  if (!confirmado) return;

  try {
    const respuesta = await apiFetch(`/admin/marcas/${idMarca}`, { method: 'DELETE' });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarToast(resultado.mensaje || 'No se pudo eliminar la marca.', 'error');
      return;
    }
    mostrarToast('Marca eliminada.');
    cargarMarcas();
  } catch (error) {
    mostrarToast('No pudimos conectar con el servidor.', 'error');
  }
}

/* ===================== CATEGORÍAS ===================== */

async function cargarCategorias() {
  const tbody = document.getElementById('tabla-categorias');
  tbody.innerHTML = '<tr><td colspan="4" class="admin-empty">Cargando…</td></tr>';

  try {
    const respuesta = await apiFetch('/admin/categorias');
    const cuerpo = await respuesta.json();

    if (!respuesta.ok || !cuerpo.success) {
      tbody.innerHTML = `<tr><td colspan="4" class="admin-empty">${escaparHtml(cuerpo.mensaje || 'No se pudieron cargar las categorías.')}</td></tr>`;
      return;
    }

    categoriasCache = cuerpo.data;
    renderizarTablaCategorias();
  } catch (error) {
    tbody.innerHTML = '<tr><td colspan="4" class="admin-empty">No pudimos conectar con el servidor.</td></tr>';
  }
}

function renderizarTablaCategorias() {
  const tbody = document.getElementById('tabla-categorias');
  actualizarStatsMarcasCategorias();
  document.getElementById('contador-categorias').textContent =
    categoriasCache.length + (categoriasCache.length === 1 ? ' resultado' : ' resultados');

  if (categoriasCache.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="admin-empty"><i aria-hidden="true" class="ti ti-mood-empty"></i>No hay categorías registradas.</td></tr>';
    return;
  }

  tbody.innerHTML = categoriasCache.map((categoria) => `
    <tr>
      <td class="admin-cell-title">${escaparHtml(categoria.nombre)}</td>
      <td>${escaparHtml(categoria.descripcion || '—')}</td>
      <td>${escaparHtml(categoria.total_productos)}</td>
      <td>
        <div class="admin-actions-cell">
          <button type="button" class="admin-icon-btn admin-icon-btn-edit" title="Editar" data-accion="editar" data-id="${categoria.id_categoria}">
            <i aria-hidden="true" class="ti ti-edit"></i>
          </button>
          <button type="button" class="admin-icon-btn admin-icon-btn-delete" title="Eliminar" data-accion="eliminar" data-id="${categoria.id_categoria}">
            <i aria-hidden="true" class="ti ti-trash"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-accion="editar"]').forEach((boton) => {
    boton.addEventListener('click', () => abrirModalEditarCategoria(Number(boton.dataset.id)));
  });
  tbody.querySelectorAll('[data-accion="eliminar"]').forEach((boton) => {
    boton.addEventListener('click', () => eliminarCategoria(Number(boton.dataset.id)));
  });
}

function abrirModalCrearCategoria() {
  categoriaEditandoId = null;
  document.getElementById('modal-categoria-titulo').textContent = 'Nueva categoría';
  document.getElementById('form-categoria').reset();
  ocultarErrorFormulario('categoria-form-error');
  mostrarModal('modal-categoria');
}

function abrirModalEditarCategoria(idCategoria) {
  const categoria = categoriasCache.find((c) => c.id_categoria === idCategoria);
  if (!categoria) return;

  categoriaEditandoId = idCategoria;
  document.getElementById('modal-categoria-titulo').textContent = 'Editar categoría';
  document.getElementById('categoria-nombre').value = categoria.nombre;
  document.getElementById('categoria-descripcion').value = categoria.descripcion || '';
  ocultarErrorFormulario('categoria-form-error');
  mostrarModal('modal-categoria');
}

async function guardarCategoria(evento) {
  evento.preventDefault();
  ocultarErrorFormulario('categoria-form-error');

  const cuerpo = {
    nombre: document.getElementById('categoria-nombre').value.trim(),
    descripcion: document.getElementById('categoria-descripcion').value.trim() || null,
  };

  const esEdicion = categoriaEditandoId !== null;
  const ruta = esEdicion ? `/admin/categorias/${categoriaEditandoId}` : '/admin/categorias';
  const metodo = esEdicion ? 'PUT' : 'POST';

  try {
    const respuesta = await apiFetch(ruta, { method: metodo, body: JSON.stringify(cuerpo) });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarErrorFormulario('categoria-form-error', resultado.mensaje || 'No se pudo guardar la categoría.');
      return;
    }

    ocultarModal('modal-categoria');
    mostrarToast(esEdicion ? 'Categoría actualizada.' : 'Categoría creada.');
    cargarCategorias();
  } catch (error) {
    mostrarErrorFormulario('categoria-form-error', 'No pudimos conectar con el servidor.');
  }
}

async function eliminarCategoria(idCategoria) {
  const confirmado = await confirmarAccion({
    titulo: 'Eliminar categoría',
    mensaje: '¿Eliminar esta categoría? Esta acción no se puede deshacer.',
    textoConfirmar: 'Eliminar',
  });
  if (!confirmado) return;

  try {
    const respuesta = await apiFetch(`/admin/categorias/${idCategoria}`, { method: 'DELETE' });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarToast(resultado.mensaje || 'No se pudo eliminar la categoría.', 'error');
      return;
    }
    mostrarToast('Categoría eliminada.');
    cargarCategorias();
  } catch (error) {
    mostrarToast('No pudimos conectar con el servidor.', 'error');
  }
}
