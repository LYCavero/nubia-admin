/**
 * Guarda de acceso y cabecera para todas las pantallas del panel
 * (todo lo que extiende base.html). Sin token guardado, redirige a
 * /login antes de que la pantalla muestre nada.
 *
 * Contrato verificado contra el backend (rama `feat/admin-catalog-api`,
 * app/auth/rutas.py): GET /api/v1/auth/me responde
 * {success, data: {id, email, rol, nombre, apellido}}. El encabezado
 * muestra "nombre apellido" como línea principal y el email como línea
 * secundaria; si el backend no trae nombre (sesión contra una versión
 * anterior de la API), cae al email como línea principal y la línea
 * secundaria queda vacía.
 */

document.addEventListener('DOMContentLoaded', () => {
  if (!getToken()) {
    window.location.href = '/login';
    return;
  }

  cargarUsuarioActual();

  const botonSalir = document.getElementById('btn-logout');
  if (botonSalir) {
    botonSalir.addEventListener('click', () => {
      clearToken();
      window.location.href = '/login';
    });
  }
});

async function cargarUsuarioActual() {
  const nombreUsuarioEl = document.getElementById('nombre-usuario');
  const emailUsuarioEl = document.getElementById('email-usuario');

  try {
    const respuesta = await apiFetch('/auth/me');
    if (!respuesta.ok) {
      return;
    }

    const cuerpo = await respuesta.json();
    if (cuerpo.success && nombreUsuarioEl) {
      const nombreCompleto = [cuerpo.data.nombre, cuerpo.data.apellido].filter(Boolean).join(' ');
      nombreUsuarioEl.textContent = nombreCompleto || cuerpo.data.email;
      if (emailUsuarioEl) {
        emailUsuarioEl.textContent = nombreCompleto ? cuerpo.data.email : '';
      }
    }
  } catch (error) {
    // apiFetch ya redirige a /login en un 401; otros errores (backend caído,
    // red) no deben romper la pantalla, solo dejan el nombre sin cargar.
  }
}
