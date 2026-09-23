/**
 * Guarda de acceso y cabecera para todas las pantallas del panel
 * (todo lo que extiende base.html). Sin token guardado, redirige a
 * /login antes de que la pantalla muestre nada.
 *
 * Contrato verificado contra el backend (rama `integration`,
 * app/auth/rutas.py): GET /api/v1/auth/me responde
 * {success, data: {id, email, rol}}. El backend no expone un campo de
 * nombre propio hoy, así que el encabezado muestra el email de la
 * sesión activa.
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

  try {
    const respuesta = await apiFetch('/auth/me');
    if (!respuesta.ok) {
      return;
    }

    const cuerpo = await respuesta.json();
    if (cuerpo.success && nombreUsuarioEl) {
      nombreUsuarioEl.textContent = cuerpo.data.email;
    }
  } catch (error) {
    // apiFetch ya redirige a /login en un 401; otros errores (backend caído,
    // red) no deben romper la pantalla, solo dejan el nombre sin cargar.
  }
}
