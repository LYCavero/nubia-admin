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
 *
 * Sprint 2 (S2-T6): también aplica el control de acceso por rol interno.
 * `MODULOS_POR_ROL` es el único lugar del frontend donde se declara qué
 * módulo puede ver cada rol; espeja los grupos de permiso del backend
 * (`app/models.py`, clase `Rol`, verificado contra la rama
 * `feat/inventory-api`):
 *  - INTERNOS (Administrador, Personal, Gerencia, Especialista): dashboard.
 *  - GESTION_CATALOGO (Administrador, Personal): productos, marcas y
 *    categorías, inventario, alertas.
 *  - GESTION_USUARIOS (Administrador): usuarios.
 *  - GESTION_CITAS (Administrador, Personal, Especialista): citas.
 * Las claves coinciden con el nombre de endpoint de Flask de cada ruta
 * (`request.endpoint`, expuesto en `<body data-modulo="...">` desde
 * base.html), así que no hace falta mantener un segundo mapeo ruta→módulo.
 * Esto es una comodidad de UI (oculta enlaces y evita pantallas en blanco);
 * el backend sigue siendo la única guardia real, vía el 404 opaco de
 * `requiere_rol` en cada endpoint.
 */

const MODULOS_POR_ROL = {
  dashboard: ['Administrador', 'Personal', 'Gerencia', 'Especialista'],
  productos: ['Administrador', 'Personal'],
  marcas_categorias: ['Administrador', 'Personal'],
  inventario: ['Administrador', 'Personal'],
  kardex: ['Administrador', 'Personal'],
  alertas: ['Administrador', 'Personal'],
  citas: ['Administrador', 'Personal', 'Especialista'],
  usuarios: ['Administrador'],
};

/**
 * Promesa que cada pantalla debe esperar antes de pedir sus propios datos
 * (S2-T10, defecto #2): hasta que esta promesa se resuelve, todavía no se
 * sabe si el rol logueado puede usar el módulo actual, así que una
 * pantalla prohibida no debe disparar su propia llamada contra un endpoint
 * que el backend le va a negar con el 404 opaco de `requiere_rol`. Se
 * resuelve en `false` solo cuando el módulo de la pantalla actual quedó
 * marcado como prohibido (y `mostrarSinAcceso()` ya reemplazó el
 * contenido); en cualquier otro caso (permitido, sin `data-modulo`, sin
 * token, o error/pérdida de red al consultar el rol) se resuelve en
 * `true`, igual que el comportamiento previo a este defecto. Cada
 * `<pantalla>.js` debe empezar su handler de `DOMContentLoaded` con
 * `if (!(await accesoPermitido)) return;` antes de pedir datos.
 */
let _resolverAccesoPermitido;
const accesoPermitido = new Promise((resolve) => { _resolverAccesoPermitido = resolve; });

document.addEventListener('DOMContentLoaded', () => {
  if (!getToken()) {
    _resolverAccesoPermitido(false);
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
      _resolverAccesoPermitido(true);
      return;
    }

    const cuerpo = await respuesta.json();
    if (cuerpo.success && nombreUsuarioEl) {
      const nombreCompleto = [cuerpo.data.nombre, cuerpo.data.apellido].filter(Boolean).join(' ');
      nombreUsuarioEl.textContent = nombreCompleto || cuerpo.data.email;
      if (emailUsuarioEl) {
        emailUsuarioEl.textContent = nombreCompleto ? cuerpo.data.email : '';
      }
      aplicarPermisosPorRol(cuerpo.data.rol);
    } else {
      _resolverAccesoPermitido(true);
    }
  } catch (error) {
    // apiFetch ya redirige a /login en un 401; otros errores (backend caído,
    // red) no deben romper la pantalla, solo dejan el nombre sin cargar.
    _resolverAccesoPermitido(true);
  }
}

/**
 * Oculta del sidebar los módulos que el rol logueado no puede usar y, si la
 * pantalla actual es uno de esos módulos prohibidos (navegación directa por
 * URL), reemplaza el contenido por un estado "sin acceso" en vez de dejar
 * que la pantalla intente pintarse con datos que la API le va a negar.
 */
function aplicarPermisosPorRol(rol) {
  const rolUsuarioEl = document.getElementById('rol-usuario');
  if (rolUsuarioEl) {
    rolUsuarioEl.textContent = rol || '';
  }

  const modulosPermitidos = new Set(
    Object.keys(MODULOS_POR_ROL).filter((modulo) => MODULOS_POR_ROL[modulo].includes(rol))
  );

  document.querySelectorAll('.sidebar-nav [data-modulo]').forEach((enlace) => {
    if (!modulosPermitidos.has(enlace.dataset.modulo)) {
      enlace.classList.add('d-none');
    }
  });

  // Un título de grupo ("Catálogo", "Cuenta"...) sin enlaces visibles debajo
  // se oculta, para que un rol con pocos módulos no vea títulos vacíos.
  document.querySelectorAll('.sidebar-nav .nav-label').forEach((titulo) => {
    let el = titulo.nextElementSibling;
    let hayVisibles = false;
    while (el && !el.classList.contains('nav-label')) {
      if (el.matches('[data-modulo]') && !el.classList.contains('d-none')) hayVisibles = true;
      el = el.nextElementSibling;
    }
    titulo.classList.toggle('d-none', !hayVisibles);
  });

  const moduloPagina = document.body.dataset.modulo;
  if (moduloPagina && Object.prototype.hasOwnProperty.call(MODULOS_POR_ROL, moduloPagina)
    && !modulosPermitidos.has(moduloPagina)) {
    mostrarSinAcceso();
    _resolverAccesoPermitido(false);
    return;
  }
  _resolverAccesoPermitido(true);
}

/**
 * Reemplaza el contenido de la pantalla (`<main class="page">`) por un
 * estado "sin acceso", armado con los mismos componentes `admin-*` del
 * resto del panel (`admin-page-header` + `admin-card`/`admin-empty`), no
 * un mensaje suelto. Puramente cosmético: el backend ya habría respondido
 * 404 a cualquier llamada que la pantalla intentara hacer.
 */
function mostrarSinAcceso() {
  const contenido = document.querySelector('main.page');
  if (!contenido) return;

  contenido.innerHTML = `
    <div class="admin-page-header">
      <div class="admin-page-title">
        <h1><i aria-hidden="true" class="ti ti-lock"></i> Sin acceso</h1>
        <p>Tu rol no tiene acceso a este módulo.</p>
      </div>
    </div>
    <div class="admin-card">
      <div class="admin-empty" style="padding:60px 24px;">
        <i aria-hidden="true" class="ti ti-lock"></i>
        No tienes acceso a este módulo. Si crees que esto es un error, contacta a un administrador.
      </div>
    </div>
  `;
}
