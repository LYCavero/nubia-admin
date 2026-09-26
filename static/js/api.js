/**
 * Cliente HTTP contra la API del backend de Nubia.
 *
 * Patrón B: la cáscara la sirve Flask, pero todos los datos se piden desde
 * el navegador con fetch. Este archivo no debe recibir nunca la URL base
 * codificada a mano: la lee de la etiqueta <meta name="api-base-url"> que
 * cada plantilla recibe desde app.py (variable de entorno API_BASE_URL).
 */

const NUBIA_TOKEN_KEY = 'nubia_admin_token';
// Marca de sesión vencida (sessionStorage): guarda la ruta en la que estaba
// el usuario cuando la API respondió 401. La lee y la borra auth.js.
const NUBIA_SESION_EXPIRADA_KEY = 'nubia_sesion_expirada';

function getApiBaseUrl() {
  const meta = document.querySelector('meta[name="api-base-url"]');
  return meta ? meta.content : '';
}

function getToken() {
  return localStorage.getItem(NUBIA_TOKEN_KEY);
}

function setToken(token) {
  localStorage.setItem(NUBIA_TOKEN_KEY, token);
}

function clearToken() {
  localStorage.removeItem(NUBIA_TOKEN_KEY);
}

/**
 * Llama a un endpoint de la API agregando el header Authorization cuando
 * hay un token guardado. Si el backend responde 401, limpia el token y
 * redirige a /login: una sesión vencida o inválida nunca debe dejar a la
 * pantalla mostrando datos a medio cargar.
 */
async function apiFetch(path, options = {}) {
  const url = `${getApiBaseUrl()}${path}`;
  const headers = new Headers(options.headers || {});
  const token = getToken();

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const respuesta = await fetch(url, { ...options, headers });

  if (respuesta.status === 401) {
    // Solo es una sesión vencida si había token; el login lo avisa y, al
    // volver a entrar, regresa a la pantalla en la que estabas.
    if (token) {
      sessionStorage.setItem(NUBIA_SESION_EXPIRADA_KEY, window.location.pathname + window.location.search);
    }
    clearToken();
    window.location.href = '/login';
    return Promise.reject(new Error('Sesión expirada o inválida.'));
  }

  return respuesta;
}
