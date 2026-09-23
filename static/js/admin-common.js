/**
 * Utilidades compartidas por las pantallas de administración (productos,
 * marcas/categorías, usuarios). No depende de ninguna pantalla en
 * particular: solo escapado de datos, toasts, un debounce para los campos
 * de búsqueda y helpers de formulario/select repetidos en las tres
 * pantallas.
 */

/**
 * Escapa un valor antes de insertarlo en HTML armado con template strings.
 * Todo dato que viene de la API pasa por acá antes de ir a innerHTML; nunca
 * se inserta un valor de la API sin escapar.
 */
function escaparHtml(valor) {
  if (valor === null || valor === undefined) {
    return '';
  }
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Retrasa la ejecución de `fn` hasta que pasen `espera` ms sin llamadas nuevas. */
function debounce(fn, espera = 350) {
  let temporizador;
  return (...args) => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => fn(...args), espera);
  };
}

function obtenerContenedorToasts() {
  let contenedor = document.getElementById('toast-container');
  if (!contenedor) {
    contenedor = document.createElement('div');
    contenedor.id = 'toast-container';
    contenedor.className = 'toast-container position-fixed bottom-0 end-0 p-3';
    contenedor.style.zIndex = '1080';
    document.body.appendChild(contenedor);
  }
  return contenedor;
}

/**
 * Muestra un toast de Bootstrap con el mensaje dado. `tipo` es 'exito' (por
 * defecto) o 'error'. El mensaje se asigna con textContent, nunca con
 * innerHTML, aunque venga de un `mensaje` de la API.
 */
function mostrarToast(mensaje, tipo = 'exito') {
  const contenedor = obtenerContenedorToasts();
  const esError = tipo === 'error';

  const toastEl = document.createElement('div');
  toastEl.className = `toast align-items-center text-white border-0 ${esError ? 'bg-danger' : 'bg-success'}`;
  toastEl.setAttribute('role', 'alert');
  toastEl.setAttribute('aria-live', 'assertive');
  toastEl.setAttribute('aria-atomic', 'true');

  const flex = document.createElement('div');
  flex.className = 'd-flex';

  const cuerpo = document.createElement('div');
  cuerpo.className = 'toast-body';
  cuerpo.textContent = mensaje;

  const botonCerrar = document.createElement('button');
  botonCerrar.type = 'button';
  botonCerrar.className = 'btn-close btn-close-white me-2 m-auto';
  botonCerrar.setAttribute('data-bs-dismiss', 'toast');

  flex.appendChild(cuerpo);
  flex.appendChild(botonCerrar);
  toastEl.appendChild(flex);
  contenedor.appendChild(toastEl);

  const toastBootstrap = new bootstrap.Toast(toastEl, { delay: 3500 });
  toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
  toastBootstrap.show();
}

/** Badge de Bootstrap para el estado activo/inactivo. No recibe datos de la API. */
function badgeEstado(activo) {
  return activo
    ? '<span class="badge rounded-pill text-bg-success">Activo</span>'
    : '<span class="badge rounded-pill text-bg-secondary">Inactivo</span>';
}

function mostrarErrorFormulario(elementoId, mensaje) {
  const el = document.getElementById(elementoId);
  if (!el) return;
  el.textContent = mensaje;
  el.classList.remove('d-none');
}

function ocultarErrorFormulario(elementoId) {
  const el = document.getElementById(elementoId);
  if (!el) return;
  el.textContent = '';
  el.classList.add('d-none');
}

/**
 * Llena un <select> con `items`, conservando el valor previamente
 * seleccionado si sigue existiendo entre las opciones nuevas. Se usa tanto
 * para los selects de filtro como para los de los formularios de creación
 * y edición.
 */
function llenarSelect(select, items, campoValor, campoTexto, textoVacio) {
  if (!select) return;
  const valorActual = select.value;

  select.innerHTML = '';
  const opcionVacia = document.createElement('option');
  opcionVacia.value = '';
  opcionVacia.textContent = textoVacio;
  select.appendChild(opcionVacia);

  items.forEach((item) => {
    const opcion = document.createElement('option');
    opcion.value = item[campoValor];
    opcion.textContent = item[campoTexto];
    select.appendChild(opcion);
  });

  select.value = valorActual;
}
