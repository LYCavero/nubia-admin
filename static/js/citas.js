/**
 * Agenda de citas (HU13). Patrón B: todo por fetch contra la API.
 * - GET /admin/citas?desde=&hasta=&estado=   semana visible (lunes a domingo)
 * - PATCH /admin/citas/<id> {estado, id_especialista}
 * - GET /public/especialistas                para el selector del modal
 * El backend decide qué ve cada rol (el Especialista solo las suyas y las
 * que no tienen especialista).
 */

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const CLASE_ESTADO = {
  Pendiente: 'admin-badge-warning',
  Confirmada: 'admin-badge-success',
  Completada: 'admin-badge-neutral citas-completada',
  Cancelada: 'admin-badge-danger',
};

let lunesVisible = lunesDe(new Date());
let citasVisibles = [];
let especialistas = [];
let citaEditando = null;

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('semana-anterior').addEventListener('click', () => moverSemana(-7));
  document.getElementById('semana-siguiente').addEventListener('click', () => moverSemana(7));
  document.getElementById('semana-hoy').addEventListener('click', () => { lunesVisible = lunesDe(new Date()); cargarCitas(); });
  document.getElementById('filtro-estado').addEventListener('change', cargarCitas);
  document.getElementById('cita-cancelar').addEventListener('click', () => ocultarModal('modal-cita'));
  document.getElementById('form-cita').addEventListener('submit', guardarCita);

  accesoPermitido.then((permitido) => {
    if (!permitido) return;
    cargarEspecialistas();
    cargarCitas();
  });
});

function lunesDe(fecha) {
  const copia = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  copia.setDate(copia.getDate() - ((copia.getDay() + 6) % 7));
  return copia;
}

function iso(fecha) {
  const d = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${d(fecha.getMonth() + 1)}-${d(fecha.getDate())}`;
}

function sumarDias(fecha, dias) {
  const copia = new Date(fecha);
  copia.setDate(copia.getDate() + dias);
  return copia;
}

function moverSemana(dias) {
  lunesVisible = sumarDias(lunesVisible, dias);
  cargarCitas();
}

async function cargarEspecialistas() {
  try {
    const respuesta = await apiFetch('/public/especialistas');
    const cuerpo = await respuesta.json();
    especialistas = cuerpo.data || [];
  } catch (error) {
    especialistas = [];
  }
}

async function cargarCitas() {
  const domingo = sumarDias(lunesVisible, 6);
  const opciones = { day: 'numeric', month: 'short' };
  document.getElementById('semana-titulo').textContent =
    `${lunesVisible.toLocaleDateString('es-PE', opciones)} – ${domingo.toLocaleDateString('es-PE', opciones)} ${domingo.getFullYear()}`;
  const estado = document.getElementById('filtro-estado').value;
  const tbody = document.getElementById('tabla-citas');
  tbody.innerHTML = '<tr><td colspan="7" class="admin-empty">Cargando…</td></tr>';

  try {
    const filtroEstado = estado ? `&estado=${encodeURIComponent(estado)}` : '';
    const respuesta = await apiFetch(`/admin/citas?desde=${iso(lunesVisible)}&hasta=${iso(domingo)}${filtroEstado}`);
    const cuerpo = await respuesta.json();
    if (!respuesta.ok || !cuerpo.success) {
      tbody.innerHTML = `<tr><td colspan="7" class="admin-empty">${escaparHtml(cuerpo.mensaje || 'No se pudieron cargar las citas.')}</td></tr>`;
      return;
    }
    citasVisibles = cuerpo.data;
    pintarResumen();
    pintarSemana();
    pintarTabla();
  } catch (error) {
    tbody.innerHTML = '<tr><td colspan="7" class="admin-empty">No pudimos conectar con el servidor.</td></tr>';
  }
}

function pintarResumen() {
  const contar = (e) => citasVisibles.filter((c) => c.estado === e).length;
  document.getElementById('stat-pendientes').textContent = contar('Pendiente');
  document.getElementById('stat-confirmadas').textContent = contar('Confirmada');
  document.getElementById('stat-completadas').textContent = contar('Completada');
  const total = citasVisibles.length;
  document.getElementById('contador-citas').textContent = `${total} ${total === 1 ? 'cita' : 'citas'}`;
}

function hora(fechaHora) {
  return fechaHora.slice(11, 16);
}

function pintarSemana() {
  const hoy = iso(new Date());
  const columnas = DIAS.map((nombre, i) => {
    const dia = sumarDias(lunesVisible, i);
    const clave = iso(dia);
    const delDia = citasVisibles.filter((c) => c.fecha_hora.startsWith(clave));
    const tarjetas = delDia.map((c) => `
      <button type="button" class="citas-evento estado-${c.estado.toLowerCase()}" data-id="${c.id}">
        <span class="citas-evento-hora">${hora(c.fecha_hora)}–${hora(c.fin)}</span>
        <span class="citas-evento-servicio">${escaparHtml(c.servicio.nombre)}</span>
        <span class="citas-evento-cliente">${escaparHtml(c.cliente.nombre)}</span>
      </button>`).join('') || '<p class="citas-vacio">Sin citas</p>';
    return `<div class="citas-dia${clave === hoy ? ' citas-dia-hoy' : ''}">
      <div class="citas-dia-cabecera">${nombre} <span>${dia.getDate()}</span></div>${tarjetas}</div>`;
  });
  const contenedor = document.getElementById('calendario-semana');
  contenedor.innerHTML = columnas.join('');
  contenedor.querySelectorAll('.citas-evento').forEach((b) => b.addEventListener('click', () => abrirCita(Number(b.dataset.id))));
}

function pintarTabla() {
  const tbody = document.getElementById('tabla-citas');
  if (citasVisibles.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="admin-empty">No hay citas en esta semana.</td></tr>';
    return;
  }
  tbody.innerHTML = citasVisibles.map((c) => `
    <tr>
      <td>${c.fecha_hora.slice(0, 10)} · ${hora(c.fecha_hora)}</td>
      <td>${escaparHtml(c.cliente.nombre)}<br><small class="text-muted">${escaparHtml(c.cliente.telefono || c.cliente.email)}</small></td>
      <td>${escaparHtml(c.servicio.nombre)}<br><small class="text-muted">${c.servicio.duracion_minutos} min · ${formatearMoneda(c.servicio.precio)}</small></td>
      <td>${escaparHtml(c.sucursal.nombre)}</td>
      <td>${c.especialista ? escaparHtml(c.especialista.nombre) : '<span class="text-muted">Por asignar</span>'}</td>
      <td><span class="admin-badge ${CLASE_ESTADO[c.estado] || ''}">${c.estado}</span></td>
      <td style="text-align:right;"><button type="button" class="admin-btn-secondary" data-id="${c.id}">Gestionar</button></td>
    </tr>`).join('');
  tbody.querySelectorAll('button[data-id]').forEach((b) => b.addEventListener('click', () => abrirCita(Number(b.dataset.id))));
}

function abrirCita(id) {
  citaEditando = citasVisibles.find((c) => c.id === id);
  if (!citaEditando) return;
  document.getElementById('modal-cita-detalle').textContent =
    `${citaEditando.cliente.nombre} · ${citaEditando.servicio.nombre} · ${citaEditando.fecha_hora.replace('T', ' ')}`;
  document.getElementById('cita-estado').value = citaEditando.estado;
  const select = document.getElementById('cita-especialista');
  select.innerHTML = '<option value="">Por asignar</option>' + especialistas
    .map((e) => `<option value="${e.id}">${escaparHtml(e.nombre)}</option>`).join('');
  select.value = citaEditando.especialista ? String(citaEditando.especialista.id) : '';
  ocultarErrorFormulario('cita-error');
  mostrarModal('modal-cita');
}

async function guardarCita(evento) {
  evento.preventDefault();
  if (!citaEditando) return;
  const especialista = document.getElementById('cita-especialista').value;
  const cuerpo = {
    estado: document.getElementById('cita-estado').value,
    id_especialista: especialista ? Number(especialista) : null,
  };
  try {
    const respuesta = await apiFetch(`/admin/citas/${citaEditando.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    });
    const datos = await respuesta.json();
    if (!respuesta.ok || !datos.success) {
      mostrarErrorFormulario('cita-error', datos.mensaje || 'No se pudo guardar.');
      return;
    }
    ocultarModal('modal-cita');
    mostrarToast('Cita actualizada');
    cargarCitas();
  } catch (error) {
    mostrarErrorFormulario('cita-error', 'No pudimos conectar con el servidor.');
  }
}
