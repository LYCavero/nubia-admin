# Pendientes del panel

## Funciones

- **Agenda de citas**: la API todavía no tiene endpoints de citas. Por eso el calendario del panel
  de control no muestra eventos, Gerencia y Especialista solo ven el panel de control y la
  pantalla de citas de `legacy/` no se reconstruyó.
- **Reportes**: caja chica, atenciones y ventas del panel de control muestran "—" hasta que
  existan sus endpoints. El bloque "Reporte semanal" tampoco tiene datos.
- **Pantalla de clientes**: la de `legacy/` es estática (filas escritas a mano). Hoy los clientes
  solo aparecen en la pantalla de usuarios.
- **Login**: recuperar contraseña, solicitar acceso, recordar datos e ingreso con redes sociales
  están deshabilitados porque no tienen función detrás.

## Correcciones

- Los textos del panel de control que dicen que una función llegará más adelante nombran sprints
  e historias de usuario ("Disponible en Sprint 4 (HU12–HU14)"). Conviene reemplazarlos por un
  texto para el usuario, como "Próximamente".
- La tarjeta del calendario del panel de control es más alta que su contenido y deja un espacio
  en blanco grande debajo.
- Los modales no tienen el botón de cerrar arriba a la derecha que pide la guía de diseño; hoy se
  cierran con "Cancelar" o haciendo clic fuera.
- El panel usa dos sets de íconos (Bootstrap Icons y Tabler Icons); la guía pide uno solo por web.
- `static/img/logo.png` pesa unos 440 KB y se muestra a 32 px de alto: conviene una versión
  reducida.
- El backend no expone `Content-Disposition` por CORS, así que el Excel del kardex casi siempre
  se descarga con el nombre por defecto (`kardex-AAAA-MM-DD.xlsx`).
- El comentario de cabecera de `static/js/shell.js` no nombra el kardex dentro del grupo de
  catálogo (el mapa `MODULOS_POR_ROL` sí lo incluye).
- Al reconstruir clientes o citas desde `legacy/`, no copiar sus referencias rotas:
  `admin/clientes.html` enlaza un `css/bootstrap.min.css` local que no existe y
  `admin/citas.html` carga un `script.js` que no existe.
