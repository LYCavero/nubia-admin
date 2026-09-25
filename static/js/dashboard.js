/**
 * Panel de control (/dashboard). Reconstruido desde
 * legacy/templates/dashboard.html (diseño de Abel), con datos reales donde
 * ya existe un endpoint y un estado vacío honesto donde no:
 *
 * - Usuarios/clientes/administradores: GET /admin/usuarios (rama
 *   feat/admin-catalog-api, app/api/admin/usuarios.py). Cliente y
 *   Administrador se distinguen por `rol` (nombre_rol), no por un id_rol
 *   fijo.
 * - Productos: GET /admin/productos (app/api/admin/productos.py). "Bajo
 *   stock" se calcula en el cliente igual que en productos.js
 *   (stock_actual <= stock_minimo), porque el endpoint no trae ese filtro.
 * - Citas, ingresos y reporte semanal: ningún endpoint existe todavía
 *   (Sprint 4: agenda de citas HU12–HU14; Sprint 5: reportes HU16). Estas
 *   tarjetas y paneles muestran "—" y una nota, nunca un número inventado.
 * - El calendario se pinta con el mes actual real (Date), sin citas: es un
 *   calendario vacío, no una plantilla estática con un mes fijo del pasado.
 */

document.addEventListener('DOMContentLoaded', () => {
  cargarSaludoUsuario();
  cargarEstadisticas();
  renderizarCalendarioMesActual();
});

async function cargarSaludoUsuario() {
  const saludoEl = document.getElementById('nombre-usuario-bienvenida');
  if (!saludoEl) return;

  try {
    const respuesta = await apiFetch('/auth/me');
    if (!respuesta.ok) return;

    const cuerpo = await respuesta.json();
    if (!cuerpo.success) return;

    const nombreCompleto = [cuerpo.data.nombre, cuerpo.data.apellido].filter(Boolean).join(' ');
    saludoEl.textContent = nombreCompleto || cuerpo.data.email;
  } catch (error) {
    // apiFetch ya redirige a /login en un 401; otros errores no deben
    // romper el resto del panel.
  }
}

async function cargarEstadisticas() {
  try {
    const [respUsuarios, respProductos] = await Promise.all([
      apiFetch('/admin/usuarios'),
      apiFetch('/admin/productos'),
    ]);

    if (respUsuarios.ok) {
      const cuerpoUsuarios = await respUsuarios.json();
      if (cuerpoUsuarios.success) {
        pintarEstadisticasUsuarios(cuerpoUsuarios.data);
      }
    }

    if (respProductos.ok) {
      const cuerpoProductos = await respProductos.json();
      if (cuerpoProductos.success) {
        pintarEstadisticasProductos(cuerpoProductos.data);
      }
    }
  } catch (error) {
    // Sin conexión con el backend: las tarjetas quedan en "—", no se rompe
    // el resto del panel (calendario y saludo siguen funcionando).
  }
}

function pintarEstadisticasUsuarios(usuarios) {
  const clientes = usuarios.filter((u) => u.rol === 'Cliente').length;
  const administradores = usuarios.filter((u) => u.rol === 'Administrador').length;

  document.getElementById('stat-usuarios').textContent = usuarios.length;
  document.getElementById('stat-clientes').textContent = clientes;
  document.getElementById('stat-administradores').textContent = administradores;
}

function pintarEstadisticasProductos(productos) {
  const activos = productos.filter((p) => p.activo).length;
  const bajoStock = productos.filter((p) => Number(p.stock_actual) <= Number(p.stock_minimo)).length;

  document.getElementById('stat-productos-total').textContent = productos.length;
  document.getElementById('stat-productos-activos').textContent = activos;
  document.getElementById('stat-productos-bajo-stock').textContent = bajoStock;
  document.getElementById('wm-productos-total').textContent = `${productos.length} Total`;
}

/** Pinta el mes calendario actual (sin citas: ningún endpoint de agenda existe todavía). */
function renderizarCalendarioMesActual() {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = ahora.getMonth();
  const diaDeHoy = ahora.getDate();

  const nombreMes = ahora.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });
  const mesEl = document.getElementById('cal-mes-actual');
  if (mesEl) mesEl.textContent = nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1);

  const primerDiaMes = new Date(anio, mes, 1);
  const totalDias = new Date(anio, mes + 1, 0).getDate();
  // getDay(): 0 = domingo … 6 = sábado. La tabla empieza en lunes, así que
  // se traslada el índice para que lunes sea 0 y domingo sea 6.
  const diasVaciosInicio = (primerDiaMes.getDay() + 6) % 7;

  const celdas = new Array(diasVaciosInicio).fill(null);
  for (let dia = 1; dia <= totalDias; dia += 1) {
    celdas.push(dia);
  }
  while (celdas.length % 7 !== 0) {
    celdas.push(null);
  }

  const filas = [];
  for (let i = 0; i < celdas.length; i += 7) {
    const semana = celdas.slice(i, i + 7);
    const columnas = semana
      .map((dia) => {
        if (dia === null) return '<td></td>';
        const esHoy = dia === diaDeHoy;
        return `<td${esHoy ? ' class="calendario-dia-hoy"' : ''}>${dia}</td>`;
      })
      .join('');
    filas.push(`<tr>${columnas}</tr>`);
  }

  const cuerpo = document.getElementById('calendario-cuerpo');
  if (cuerpo) cuerpo.innerHTML = filas.join('');
}
