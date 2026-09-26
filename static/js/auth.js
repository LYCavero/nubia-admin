/**
 * Lógica de la pantalla de login.
 *
 * Contrato verificado contra el backend (rama `integration`,
 * app/auth/rutas.py): POST /api/v1/auth/admin/login recibe {email,
 * password} y responde {success, data: {access_token}} en 200, o
 * {success: false, mensaje} en 401.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Si ya hay una sesión guardada, no tiene sentido mostrar el login de nuevo.
  if (getToken()) {
    window.location.href = '/dashboard';
    return;
  }

  const formulario = document.getElementById('formulario-login');
  const mensajeError = document.getElementById('mensaje-error');
  const botonIngresar = document.getElementById('btn-ingresar');

  // Si llegamos aquí porque la sesión venció (401 en apiFetch), se avisa y,
  // tras volver a entrar, se regresa a la pantalla en la que estabas. Solo
  // se aceptan rutas internas del panel.
  const rutaPrevia = sessionStorage.getItem(NUBIA_SESION_EXPIRADA_KEY);
  sessionStorage.removeItem(NUBIA_SESION_EXPIRADA_KEY);
  const destino = rutaPrevia && rutaPrevia.startsWith('/') && !rutaPrevia.startsWith('//')
    ? rutaPrevia
    : '/dashboard';
  if (rutaPrevia) {
    mensajeError.textContent = 'Tu sesión expiró. Vuelve a iniciar sesión para continuar.';
    mensajeError.hidden = false;
  }

  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    mensajeError.hidden = true;
    mensajeError.textContent = '';
    botonIngresar.disabled = true;

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    try {
      const respuesta = await fetch(`${getApiBaseUrl()}/auth/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      let cuerpo;
      try {
        cuerpo = await respuesta.json();
      } catch (error) {
        cuerpo = null;
      }

      if (!respuesta.ok || !cuerpo || !cuerpo.success) {
        mensajeError.textContent = (cuerpo && cuerpo.mensaje) || 'No se pudo iniciar sesión.';
        mensajeError.hidden = false;
        return;
      }

      setToken(cuerpo.data.access_token);
      window.location.href = destino;
    } catch (error) {
      mensajeError.textContent = 'No pudimos conectar con el servidor de Nubia. Intenta nuevamente.';
      mensajeError.hidden = false;
    } finally {
      botonIngresar.disabled = false;
    }
  });
});
