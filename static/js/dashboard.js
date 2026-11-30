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
 * - Citas de hoy: `citas_hoy` de /admin/resumen (HU13).
 * - Ingresos: no hay endpoint de reportes (HU16); la tarjeta muestra "—".
 * - El calendario pinta el mes actual y, para los roles con acceso a la
 *   agenda, la cantidad de citas activas de cada dia (GET /admin/citas).
 *   Gerencia no tiene acceso a la agenda: ve el mes sin citas.
 */

// Mes que muestra el calendario: 0 = el actual, -1 = el anterior, 1 = el siguiente.
let desplazamientoMes = 0;

function mesVisible() {
  const hoy = new Date();
  return new Date(hoy.getFullYear(), hoy.getMonth() + desplazamientoMes, 1);
}

function cambiarMes(delta) {
  desplazamientoMes += delta;
  renderizarCalendarioMesActual();
  cargarCitasDelMes();
}

document.addEventListener('DOMContentLoaded', () => {
  renderizarCalendarioMesActual();
  document.getElementById('cal-mes-anterior')?.addEventListener('click', () => cambiarMes(-1));
  document.getElementById('cal-mes-siguiente')?.addEventListener('click', () => cambiarMes(1));

  // Defecto #2 (S2-T10): no pedir datos mientras el rol todavia no se sabe
  // permitido para este modulo (ver shell.js). En la practica "dashboard"
  // esta permitido para los cuatro roles internos, pero se aplica el mismo
  // chequeo que en el resto de pantallas por consistencia.
  accesoPermitido.then((permitido) => {
    if (!permitido) return;
    cargarSaludoUsuario();
    cargarResumen();
    cargarCitasDelMes();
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
    const textoPorRol = {
      Administrador: 'Desde aquí gestionas el catálogo, el inventario, la agenda de citas y los usuarios.',
      Personal: 'Desde aquí gestionas el catálogo, el inventario y la agenda de citas.',
      Gerencia: 'Aquí ves el resumen del negocio: usuarios, productos, stock bajo y lotes por vencer.',
      Especialista: 'Aquí ves el resumen del día y, en Citas, tu agenda de asesorías.',
    };
    const textoEl = document.getElementById('texto-bienvenida-rol');
    if (textoEl && textoPorRol[cuerpo.data.rol]) textoEl.textContent = textoPorRol[cuerpo.data.rol];
    if (cuerpo.data.rol === 'Gerencia') {
      const enlace = document.getElementById('enlace-ver-agenda');
      if (enlace) enlace.remove();
    }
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

async function cargarCitasDelMes() {
  // Gerencia no tiene acceso a la agenda (Rol.GESTION_CITAS): no se pide, para no generar un 404.
  try {
    const yo = await (await apiFetch('/auth/me')).json();
    if (!yo.success || !['Administrador', 'Personal', 'Especialista'].includes(yo.data.rol)) return;
  } catch (error) {
    return;
  }
  const ahora = mesVisible();
  const dosDigitos = (n) => String(n).padStart(2, '0');
  const desde = `${ahora.getFullYear()}-${dosDigitos(ahora.getMonth() + 1)}-01`;
  const ultimo = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 0).getDate();
  const hasta = `${ahora.getFullYear()}-${dosDigitos(ahora.getMonth() + 1)}-${dosDigitos(ultimo)}`;
  try {
    const respuesta = await apiFetch(`/admin/citas?desde=${desde}&hasta=${hasta}`);
    if (!respuesta.ok) return; // Gerencia: 404 opaco, calendario sin citas
    const cuerpo = await respuesta.json();
    const activas = (cuerpo.data || []).filter((c) => c.estado === 'Pendiente' || c.estado === 'Confirmada');
    const porDia = {};
    activas.forEach((c) => { const dia = Number(c.fecha_hora.slice(8, 10)); porDia[dia] = (porDia[dia] || 0) + 1; });
    document.querySelectorAll('#calendario-cuerpo td[data-dia]').forEach((td) => {
      const total = porDia[Number(td.dataset.dia)];
      if (total) td.insertAdjacentHTML('beforeend', `<span class="calendario-citas">${total} ${total === 1 ? 'cita' : 'citas'}</span>`);
    });
    const resumen = document.getElementById('cal-resumen-citas');
    if (resumen) resumen.textContent = `${activas.length} ${activas.length === 1 ? 'cita activa' : 'citas activas'} en el mes`;
  } catch (error) {
    // Sin conexion: el calendario queda sin citas.
  }
}

function pintarResumen(resumen) {
  const citasHoy = resumen.citas_hoy ?? '—';
  document.getElementById('stat-citas-hoy').textContent = citasHoy;
  document.getElementById('wm-citas-hoy').textContent = citasHoy;
  document.getElementById('wm-lotes-vencer').textContent = resumen.lotes_por_vencer;
  document.getElementById('wm-stock-bajo').textContent = resumen.productos_bajo_stock;
  document.getElementById('stat-usuarios').textContent = resumen.usuarios_total;
  document.getElementById('stat-clientes').textContent = resumen.clientes_total;
  document.getElementById('stat-administradores').textContent = resumen.administradores_total;
  document.getElementById('stat-productos-total').textContent = resumen.productos_total;
  document.getElementById('stat-productos-activos').textContent = resumen.productos_activos;
  document.getElementById('stat-productos-bajo-stock').textContent = resumen.productos_bajo_stock;
  document.getElementById('stat-lotes-por-vencer').textContent = resumen.lotes_por_vencer;
  document.getElementById('wm-productos-total').textContent = `${resumen.productos_total} Total`;
}

/** Pinta el mes calendario actual; `cargarCitasDelMes` le agrega las citas. */
function renderizarCalendarioMesActual() {
  const ahora = mesVisible();
  const anio = ahora.getFullYear();
  const mes = ahora.getMonth();
  const hoyReal = new Date();
  const diaDeHoy = hoyReal.getFullYear() === anio && hoyReal.getMonth() === mes ? hoyReal.getDate() : -1;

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
        return `<td data-dia="${dia}"${esHoy ? ' class="calendario-dia-hoy"' : ''}>${dia}</td>`;
      })
      .join('');
    filas.push(`<tr>${columnas}</tr>`);
  }

  const cuerpo = document.getElementById('calendario-cuerpo');
  if (cuerpo) cuerpo.innerHTML = filas.join('');
}
