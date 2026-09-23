/**
 * Panel de control (/dashboard). Reconstruido desde
 * legacy/templates/dashboard.html (diseño de Abel), con datos reales donde
 * ya existe un endpoint y un estado vacío honesto donde no:
 *
 * - Usuarios/clientes/administradores/productos/lotes por vencer: GET
 *   /admin/resumen (rama feat/inventory-api, app/api/admin/resumen.py, S2-T1).
 *   Disponible para cualquier rol interno (Administrador, Personal,
 *   Gerencia, Especialista), a diferencia de /admin/usuarios y
 *   /admin/productos que antes alimentaban esta pantalla y están
 *   restringidos a GESTION_USUARIOS/GESTION_CATALOGO: por eso Gerencia y
 *   Especialista (que solo ven este módulo) ahora sí obtienen datos reales
 *   en vez de tarjetas en "—".
 * - Citas, ingresos y reporte semanal: ningún endpoint existe todavía
 *   (Sprint 4: agenda de citas HU12–HU14; Sprint 5: reportes HU16). Estas
 *   tarjetas y paneles muestran "—" y una nota, nunca un número inventado.
 * - El calendario se pinta con el mes actual real (Date), sin citas: es un
 *   calendario vacío, no una plantilla estática con un mes fijo del pasado.
 */

document.addEventListener('DOMContentLoaded', () => {
  renderizarCalendarioMesActual();

  // Defecto #2 (S2-T10): no pedir datos mientras el rol todavia no se sabe
  // permitido para este modulo (ver shell.js). En la practica "dashboard"
  // esta permitido para los cuatro roles internos, pero se aplica el mismo
  // chequeo que en el resto de pantallas por consistencia.
  accesoPermitido.then((permitido) => {
    if (!permitido) return;
    cargarSaludoUsuario();
    cargarResumen();
  });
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

async function cargarResumen() {
  try {
    const respuesta = await apiFetch('/admin/resumen');
    if (!respuesta.ok) return;

    const cuerpo = await respuesta.json();
    if (!cuerpo.success) return;

    pintarResumen(cuerpo.data);
  } catch (error) {
    // Sin conexión con el backend: las tarjetas quedan en "—", no se rompe
    // el resto del panel (calendario y saludo siguen funcionando).
  }
}

function pintarResumen(resumen) {
  document.getElementById('stat-usuarios').textContent = resumen.usuarios_total;
  document.getElementById('stat-clientes').textContent = resumen.clientes_total;
  document.getElementById('stat-administradores').textContent = resumen.administradores_total;
  document.getElementById('stat-productos-total').textContent = resumen.productos_total;
  document.getElementById('stat-productos-activos').textContent = resumen.productos_activos;
  document.getElementById('stat-productos-bajo-stock').textContent = resumen.productos_bajo_stock;
  document.getElementById('stat-lotes-por-vencer').textContent = resumen.lotes_por_vencer;
  document.getElementById('wm-productos-total').textContent = `${resumen.productos_total} Total`;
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
