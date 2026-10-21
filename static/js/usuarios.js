/**
 * Pantalla de usuarios (HU02). Contrato verificado contra el backend (rama
 * feat/admin-catalog-api, app/api/admin/usuarios.py, roles.py):
 * {success, mensaje?, data?}. El backend impide que un administrador se
 * desactive a sí mismo o se cambie su propio rol (403 en ambos casos), y
 * responde 409 si el email ya está registrado.
 */

let usuariosCache = [];
let rolesCache = [];
let usuarioEditandoId = null;

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-nuevo-usuario').addEventListener('click', abrirModalCrearUsuario);
  document.getElementById('form-usuario').addEventListener('submit', guardarUsuario);
  document.getElementById('usuario-modal-cancelar').addEventListener('click', () => ocultarModal('modal-usuario'));

  document.getElementById('filtro-busqueda').addEventListener('input', debounce(cargarUsuarios, 350));
  document.getElementById('filtro-rol').addEventListener('change', cargarUsuarios);
  document.getElementById('filtro-estado').addEventListener('change', cargarUsuarios);

  // Defecto #2 (S2-T10): no pedir datos mientras el rol todavia no se sabe
  // permitido para este modulo (ver shell.js). Los listeners de arriba se
  // registran igual, sin esperar: son gratis y `mostrarSinAcceso()` ya
  // reemplaza este contenido si el modulo termina prohibido.
  accesoPermitido.then((permitido) => {
    if (!permitido) return;
    cargarRoles();
    cargarUsuarios();
  });
});

async function cargarRoles() {
  try {
    const respuesta = await apiFetch('/admin/roles');
    const cuerpo = await respuesta.json();
    rolesCache = (cuerpo.success && cuerpo.data) || [];

    llenarSelect(document.getElementById('filtro-rol'), rolesCache, 'id_rol', 'nombre_rol', 'Todos los roles');
    llenarSelect(document.getElementById('usuario-rol'), rolesCache, 'id_rol', 'nombre_rol', 'Selecciona un rol');
  } catch (error) {
    mostrarToast('No se pudieron cargar los roles.', 'error');
  }
}

function construirQueryUsuarios() {
  const parametros = new URLSearchParams();
  const q = document.getElementById('filtro-busqueda').value.trim();
  const idRol = document.getElementById('filtro-rol').value;
  const activo = document.getElementById('filtro-estado').value;

  if (q) parametros.set('q', q);
  if (idRol) parametros.set('id_rol', idRol);
  if (activo) parametros.set('activo', activo);

  const cadena = parametros.toString();
  return cadena ? `?${cadena}` : '';
}

async function cargarUsuarios() {
  const tbody = document.getElementById('tabla-usuarios');
  tbody.innerHTML = '<tr><td colspan="5" class="admin-empty">Cargando…</td></tr>';

  try {
    const respuesta = await apiFetch(`/admin/usuarios${construirQueryUsuarios()}`);
    const cuerpo = await respuesta.json();

    if (!respuesta.ok || !cuerpo.success) {
      tbody.innerHTML = `<tr><td colspan="5" class="admin-empty">${escaparHtml(cuerpo.mensaje || 'No se pudieron cargar los usuarios.')}</td></tr>`;
      return;
    }

    usuariosCache = cuerpo.data;
    renderizarTablaUsuarios();
  } catch (error) {
    tbody.innerHTML = '<tr><td colspan="5" class="admin-empty">No pudimos conectar con el servidor.</td></tr>';
  }
}

/** Actualiza las tarjetas de resumen a partir de la lista actualmente cargada (ya filtrada por el servidor). */
function actualizarStatsUsuarios() {
  document.getElementById('stat-total').textContent = usuariosCache.length;
  document.getElementById('stat-activos').textContent = usuariosCache.filter((u) => u.activo).length;
  document.getElementById('stat-administradores').textContent =
    usuariosCache.filter((u) => u.rol === 'Administrador').length;
  document.getElementById('contador-usuarios').textContent =
    usuariosCache.length + (usuariosCache.length === 1 ? ' resultado' : ' resultados');
}

function renderizarTablaUsuarios() {
  const tbody = document.getElementById('tabla-usuarios');
  actualizarStatsUsuarios();

  if (usuariosCache.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="admin-empty"><i aria-hidden="true" class="ti ti-mood-empty"></i>No se encontraron usuarios.</td></tr>';
    return;
  }

  tbody.innerHTML = usuariosCache.map((usuario) => `
    <tr>
      <td>
        <div class="admin-cell-title">${escaparHtml(usuario.nombre)} ${escaparHtml(usuario.apellido)}</div>
        <div class="admin-cell-sub">${escaparHtml(usuario.email)}</div>
      </td>
      <td>${escaparHtml(usuario.telefono || '—')}</td>
      <td>${escaparHtml(usuario.rol || '—')}</td>
      <td>${badgeEstado(usuario.activo)}</td>
      <td>
        <div class="admin-actions-cell">
          <button type="button" class="admin-icon-btn admin-icon-btn-edit" title="Editar" data-accion="editar" data-id="${usuario.id_usuario}">
            <i aria-hidden="true" class="ti ti-edit"></i>
          </button>
          ${usuario.activo
            ? `<button type="button" class="admin-icon-btn admin-icon-btn-delete" title="Desactivar" data-accion="desactivar" data-id="${usuario.id_usuario}"><i aria-hidden="true" class="ti ti-ban"></i></button>`
            : `<button type="button" class="admin-icon-btn admin-icon-btn-success" title="Reactivar" data-accion="reactivar" data-id="${usuario.id_usuario}"><i aria-hidden="true" class="ti ti-rotate-clockwise"></i></button>`}
        </div>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-accion="editar"]').forEach((boton) => {
    boton.addEventListener('click', () => abrirModalEditarUsuario(Number(boton.dataset.id)));
  });
  tbody.querySelectorAll('[data-accion="desactivar"]').forEach((boton) => {
    boton.addEventListener('click', () => desactivarUsuario(Number(boton.dataset.id)));
  });
  tbody.querySelectorAll('[data-accion="reactivar"]').forEach((boton) => {
    boton.addEventListener('click', () => reactivarUsuario(Number(boton.dataset.id)));
  });
}

function abrirModalCrearUsuario() {
  usuarioEditandoId = null;
  document.getElementById('modal-usuario-titulo').textContent = 'Nuevo usuario';
  document.getElementById('form-usuario').reset();
  document.getElementById('usuario-password-label').textContent = 'Contraseña';
  document.getElementById('usuario-password').required = true;
  document.getElementById('usuario-password-ayuda').textContent = 'Mínimo 8 caracteres.';
  ocultarErrorFormulario('usuario-form-error');
  mostrarModal('modal-usuario');
}

function abrirModalEditarUsuario(idUsuario) {
  const usuario = usuariosCache.find((u) => u.id_usuario === idUsuario);
  if (!usuario) return;

  usuarioEditandoId = idUsuario;
  document.getElementById('modal-usuario-titulo').textContent = 'Editar usuario';
  document.getElementById('usuario-nombre').value = usuario.nombre;
  document.getElementById('usuario-apellido').value = usuario.apellido;
  document.getElementById('usuario-email').value = usuario.email;
  document.getElementById('usuario-telefono').value = usuario.telefono || '';
  document.getElementById('usuario-rol').value = usuario.id_rol || '';
  document.getElementById('usuario-password').value = '';
  document.getElementById('usuario-password').required = false;
  document.getElementById('usuario-password-label').textContent = 'Nueva contraseña (opcional)';
  document.getElementById('usuario-password-ayuda').textContent =
    'Déjala en blanco para mantener la contraseña actual. Si la completas, mínimo 8 caracteres.';
  ocultarErrorFormulario('usuario-form-error');
  mostrarModal('modal-usuario');
}

async function guardarUsuario(evento) {
  evento.preventDefault();
  ocultarErrorFormulario('usuario-form-error');

  const esEdicion = usuarioEditandoId !== null;
  const password = document.getElementById('usuario-password').value;

  const cuerpo = {
    nombre: document.getElementById('usuario-nombre').value.trim(),
    apellido: document.getElementById('usuario-apellido').value.trim(),
    email: document.getElementById('usuario-email').value.trim(),
    telefono: document.getElementById('usuario-telefono').value.trim() || null,
    id_rol: Number(document.getElementById('usuario-rol').value),
  };

  if (!esEdicion || password) {
    cuerpo.password = password;
  }

  const ruta = esEdicion ? `/admin/usuarios/${usuarioEditandoId}` : '/admin/usuarios';
  const metodo = esEdicion ? 'PUT' : 'POST';

  try {
    const respuesta = await apiFetch(ruta, { method: metodo, body: JSON.stringify(cuerpo) });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarErrorFormulario('usuario-form-error', resultado.mensaje || 'No se pudo guardar el usuario.');
      return;
    }

    ocultarModal('modal-usuario');
    mostrarToast(esEdicion ? 'Usuario actualizado.' : 'Usuario creado.');
    cargarUsuarios();
  } catch (error) {
    mostrarErrorFormulario('usuario-form-error', 'No pudimos conectar con el servidor.');
  }
}

async function desactivarUsuario(idUsuario) {
  const confirmado = await confirmarAccion({
    titulo: 'Desactivar usuario',
    mensaje: '¿Desactivar este usuario? No podrá volver a iniciar sesión hasta que lo reactives.',
    textoConfirmar: 'Desactivar',
  });
  if (!confirmado) return;

  try {
    const respuesta = await apiFetch(`/admin/usuarios/${idUsuario}`, { method: 'DELETE' });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarToast(resultado.mensaje || 'No se pudo desactivar el usuario.', 'error');
      return;
    }
    mostrarToast('Usuario desactivado.');
    cargarUsuarios();
  } catch (error) {
    mostrarToast('No pudimos conectar con el servidor.', 'error');
  }
}

async function reactivarUsuario(idUsuario) {
  const confirmado = await confirmarAccion({
    titulo: 'Reactivar usuario',
    mensaje: '¿Reactivar este usuario?',
    textoConfirmar: 'Reactivar',
    peligroso: false,
  });
  if (!confirmado) return;

  try {
    const respuesta = await apiFetch(`/admin/usuarios/${idUsuario}`, {
      method: 'PUT',
      body: JSON.stringify({ activo: true }),
    });
    const resultado = await respuesta.json();

    if (!respuesta.ok || !resultado.success) {
      mostrarToast(resultado.mensaje || 'No se pudo reactivar el usuario.', 'error');
      return;
    }
    mostrarToast('Usuario reactivado.');
    cargarUsuarios();
  } catch (error) {
    mostrarToast('No pudimos conectar con el servidor.', 'error');
  }
}
