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

/**
 * Formatea un monto en soles con separador de miles y 2 decimales, ej.
 * "S/ 1,234.50" (S2 ampliación: kardex valorizado e ingreso con costo). No
 * usa `toLocaleString('es-PE', ...)` porque los locales es-* invierten los
 * separadores (punto de millar, coma decimal); se fuerza 'en-US' para
 * lograr el formato que el equipo acordó.
 */
function formatearMoneda(valor) {
  const numero = Number(valor) || 0;
  return `S/ ${numero.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Retrasa la ejecución de `fn` hasta que pasen `espera` ms sin llamadas nuevas. */
function debounce(fn, espera = 350) {
  let temporizador;
  return (...args) => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => fn(...args), espera);
  };
}

/**
 * Muestra el toast compartido (`#admin-toast`, definido una sola vez en
 * base.html) con el mensaje dado. `tipo` es 'exito' (por defecto) o 'error'.
 * El mensaje se asigna con textContent, nunca con innerHTML, aunque venga de
 * un `mensaje` de la API.
 */
let temporizadorToastAdmin;
function mostrarToast(mensaje, tipo = 'exito') {
  const toastEl = document.getElementById('admin-toast');
  if (!toastEl) return;
  const esError = tipo === 'error';

  document.getElementById('admin-toast-msg').textContent = mensaje;
  toastEl.classList.toggle('admin-toast-error', esError);
  toastEl.querySelector('i').className = esError ? 'ti ti-alert-circle' : 'ti ti-circle-check';
  toastEl.classList.add('show');

  clearTimeout(temporizadorToastAdmin);
  temporizadorToastAdmin = setTimeout(() => toastEl.classList.remove('show'), 3200);
}

/** Badge del sistema de diseño de Abel para el estado activo/inactivo. No recibe datos de la API. */
function badgeEstado(activo) {
  return activo
    ? '<span class="admin-badge admin-badge-success"><i aria-hidden="true" class="ti ti-circle-check"></i>Activo</span>'
    : '<span class="admin-badge admin-badge-neutral"><i aria-hidden="true" class="ti ti-circle-x"></i>Inactivo</span>';
}

/** Muestra el modal (`.admin-overlay`) con el id dado. */
function mostrarModal(idOverlay) {
  const overlay = document.getElementById(idOverlay);
  if (overlay) overlay.classList.add('show');
}

/** Oculta el modal (`.admin-overlay`) con el id dado. */
function ocultarModal(idOverlay) {
  const overlay = document.getElementById(idOverlay);
  if (overlay) overlay.classList.remove('show');
}

// Cerrar cualquier modal al hacer clic en el fondo (fuera de `.admin-modal`),
// igual que el overlay de citas.html en legacy/.
document.addEventListener('click', (evento) => {
  if (evento.target.classList && evento.target.classList.contains('admin-overlay')) {
    evento.target.classList.remove('show');
  }
});

/**
 * Reemplazo del `confirm()` nativo del navegador con el modal del sistema
 * de diseño (`#admin-confirmacion`, declarado una sola vez en base.html).
 * Devuelve una Promise<boolean>: true si el usuario confirma, false si
 * cancela, cierra el modal por el fondo, o si `#admin-confirmacion` no
 * existe en la página (entonces cae al `confirm()` nativo en vez de
 * bloquear la acción). `peligroso` (true por defecto) pinta el ícono y el
 * botón de aceptar en rojo (`admin-modal-icon-warn` / `admin-btn-danger`);
 * en falso usa los tonos neutros del modal de edición.
 */
function confirmarAccion({ titulo = 'Confirmar acción', mensaje = '', textoConfirmar = 'Confirmar', peligroso = true } = {}) {
  const overlay = document.getElementById('admin-confirmacion');
  if (!overlay) {
    return Promise.resolve(window.confirm(mensaje || titulo));
  }

  return new Promise((resolve) => {
    document.getElementById('admin-confirmacion-titulo').textContent = titulo;
    document.getElementById('admin-confirmacion-mensaje').textContent = mensaje;

    const botonAceptar = document.getElementById('admin-confirmacion-aceptar');
    const botonCancelar = document.getElementById('admin-confirmacion-cancelar');
    const icono = document.getElementById('admin-confirmacion-icono');

    botonAceptar.textContent = textoConfirmar;
    botonAceptar.classList.toggle('admin-btn-danger', peligroso);
    icono.classList.toggle('admin-modal-icon-warn', peligroso);
    icono.classList.toggle('admin-modal-icon-edit', !peligroso);

    const finalizar = (resultado) => {
      ocultarModal('admin-confirmacion');
      botonAceptar.removeEventListener('click', alAceptar);
      botonCancelar.removeEventListener('click', alCancelar);
      overlay.removeEventListener('click', alFondo);
      resolve(resultado);
    };
    const alAceptar = () => finalizar(true);
    const alCancelar = () => finalizar(false);
    const alFondo = (evento) => {
      if (evento.target === overlay) finalizar(false);
    };

    botonAceptar.addEventListener('click', alAceptar);
    botonCancelar.addEventListener('click', alCancelar);
    overlay.addEventListener('click', alFondo);

    mostrarModal('admin-confirmacion');
  });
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
