# CLAUDE.md — Frontend admin (`nubia-admin`)

## Qué es este repo

Panel administrativo interno del proyecto Nubia. Consume la API del
backend (`Integrador-software-Sistema-ecommerce`); no accede a la base de
datos directamente. El `README.md` de este repo describe la arquitectura
general de los tres frentes; este archivo la complementa, no la reemplaza.

## Stack: decidido — Flask + Jinja2, patrón B (cáscara + fetch)

Decisión tomada el 2026-09-16 (detalle y rationale completos en el
`CLAUDE.md` raíz de Nubia). El `README.md` todavía dice "por definir"; esa
mención quedó obsoleta. El stack es Flask + Jinja2 para la cáscara de la
aplicación; todos los datos se piden desde el navegador con `fetch` vanilla
(patrón B), no del lado del servidor:

- Flask renderiza solo el layout: plantilla base, sidebar, cabecera.
- El navegador llama a la API del backend (`Integrador-software-Sistema-ecommerce`)
  vía `fetch` para toda la data (login, dashboard, clientes, citas).
- El JWT se guarda en el navegador (`localStorage`) y se envía como header
  `Authorization: Bearer <token>` en cada llamada.
- El backend ya tiene CORS habilitado para el origen de este frontend: el
  default de `CORS_ORIGINS` en `config.py` (rama `integration`) incluye
  `http://localhost:5002` (ver `Integrador-software-Sistema-ecommerce/CLAUDE.md`).
- Razón del patrón B en vez de SSR: nadie indexa un panel interno, y las
  pantallas de `legacy/` ya son CRUD del lado del cliente en JavaScript, así
  que conviene reutilizarlas reemplazando los arreglos hardcodeados por
  llamadas reales a la API.

La implementación arrancó en la rama `feat/admin-shell`: existe `app.py`
(un único archivo Flask en la raíz, igual que `nubia-web`),
`requirements.txt`, `.env.example` y la cáscara completa
(`templates/base.html` con sidebar y cabecera, `templates/login.html`,
`static/js/api.js`, `static/js/auth.js`, `static/js/shell.js`). Rutas
servidas: `/login`, `/` (redirige a `/dashboard`), `/dashboard`,
`/productos`, `/marcas-categorias` y `/usuarios`. Las tres últimas son
pantallas CRUD reales (Sprint 1: HU02–HU04) sobre los endpoints
`/api/v1/admin/{productos,marcas,categorias,usuarios,roles}` de la rama
`feat/admin-catalog-api` del backend; comparten helpers en
`static/js/admin-common.js` (escape de HTML, toasts, debounce, selects). El
`.gitignore` ya fue actualizado (commit `ef02e68`): dejó de ser
boilerplate de Node y ahora es un `.gitignore` de Python/Flask, espejo del
de `nubia-web` (cubre `__pycache__/`, `.venv/`, `venv/`, `*.py[cod]`,
`.pytest_cache/`, `instance/`, `.mypy_cache/`, `.ruff_cache/`, más las
entradas de editor y sistema operativo); `.env.example` sigue siendo
versionable.

### Herencia de plantillas Jinja (obligatoria)

Ambos frontends del proyecto deben usar herencia de plantillas
(`{% extends %}` / `{% block %}`) con un único `base.html`. Hoy
`legacy/templates/admin/citas.html` y `legacy/templates/admin/clientes.html`
duplican el sidebar completo entre sí; esa duplicación es parte de lo que
hay que dejar atrás, no algo para reproducir en el frontend reconstruido: un
solo `base.html` debe reemplazar ambas copias.

## `legacy/`: especificación, no código que corre

`legacy/` es una copia fiel de cuatro pantallas administrativas tomadas
del monolito backend en el commit `c2f8d70`. Su propio `README.md` dice
explícitamente: "Este codigo no se ejecuta en este repositorio". Son
plantillas Jinja2 que dependen del servidor Flask; sirven como
especificación visual y funcional para reconstruir el panel con el stack
que se decida.

**Verificado en esta sesión (2026-09-16): `legacy/` no está
desactualizado.** Comparando las cuatro plantillas entre `main` y
`origin/master` con `git diff --ignore-all-space`: `clientes.html` es
idéntica, `dashboard.html` y `citas.html` difieren en 1 línea,
`inicio_sesion.html` en 2. El diff aparente de 380 inserciones/380
eliminaciones era puramente CRLF vs LF. El compañero no tocó las
pantallas de admin. La comparación se hizo contra `origin/master`; la rama
`origin/integration` (fuente de verdad actual del backend, ver `CLAUDE.md`
raíz de Nubia) desciende de `master`, así que la conclusión se mantiene.

## Las cuatro pantallas

| Pantalla | Plantilla | Datos que necesita | Endpoints que la alimentan |
|---|---|---|---|
| Login | `legacy/templates/inicio_sesion.html` | `usuario` (email o nombre) + `contrasena` por formulario | `POST /api/v1/auth/admin/login` ya existe |
| Dashboard | `legacy/templates/dashboard.html` | `nombre_usuario`, `usuarios_count`, `clientes_count`, `admins_count`, `citas_count`, `total_productos`, `ingresos_totales`, listado de `citas` | Ninguno existe todavía. No hay endpoint de estadísticas/resumen ni de citas ni de reportes en el backend (ver superficie de API faltante en el CLAUDE.md del backend). El calendario de la plantilla es HTML fijo, no depende de datos |
| Clientes | `legacy/templates/admin/clientes.html` | Actualmente ninguno: la plantilla es estática, las filas de clientes están escritas a mano en el HTML | Para reemplazar el mock hace falta CRUD de usuarios/clientes, hoy inexistente en la API |
| Citas | `legacy/templates/admin/citas.html` | Listado completo de `citas` | No existe ningún endpoint de citas en la API |

`admin/clientes.html` y `admin/citas.html` tienen CRUD del lado del
cliente con bastante funcionalidad (búsqueda, filtros, modales, calendario
semanal), pero operan enteramente sobre arreglos de JavaScript
hardcodeados en memoria, sin ninguna llamada de red. Al reconstruir estas
pantallas, ese CRUD mock debe reemplazarse por llamadas reales a la API.

## Referencias muertas conocidas

- `admin/clientes.html` enlaza `css/bootstrap.min.css`, un archivo local
  que no existe (404 en cada carga). Bootstrap ya llega por CDN en la
  misma plantilla, así que es inofensivo, pero debe eliminarse al
  reconstruir la pantalla.
- `admin/citas.html` referencia un `script.js` que no existe.

## Convenciones

- No hay build tooling instalado (ni falta hace: Flask + Jinja2 sirve las
  plantillas directamente). La cáscara (`app.py` en la raíz, un único
  archivo, sin paquete `app/`) ya existe. Cada pantalla nueva extiende
  `base.html`, pide sus datos con `apiFetch` de `static/js/api.js` y carga
  su JS propio (`static/js/<pantalla>.js`) en `{% block scripts %}`. Los
  valores que vienen de la API se insertan siempre con `escaparHtml` o
  `textContent`.
- Plan y avance del Sprint 1: `odd/tasks/sprint-1-admin.md`.
- Los secretos y credenciales nunca se versionan: usar `.env` a partir de
  `.env.example` (convención ya declarada en el `README.md` de este
  repo).
- Diseño visual: toda pantalla, incluidas las que Abel nunca diseñó, sigue
  las convenciones de la siguiente sección. No se acepta una pantalla nueva
  con markup Bootstrap genérico (tablas, modales o toasts de Bootstrap):
  ver "## Convenciones de diseño".

## Roles internos y control de acceso (Sprint 2)

Desde S2-T6 el panel acepta cualquier rol interno (Administrador, Personal,
Gerencia, Especialista; Cliente no puede loguearse). `static/js/shell.js`
declara `MODULOS_POR_ROL`, el único lugar del frontend con el mapa
módulo→roles permitidos, espejo de los grupos de permiso del backend
(`Rol.INTERNOS`/`GESTION_CATALOGO`/`GESTION_USUARIOS` en
`Integrador-software-Sistema-ecommerce/app/models.py`): Administrador ve
todo; Personal ve dashboard, productos, marcas/categorías, inventario,
kardex y alertas; Gerencia y Especialista solo ven el dashboard (reportes
y agenda llegan en Sprint 4/5). Tras `GET /auth/me`, `shell.js` oculta del sidebar
los enlaces (`[data-modulo]`) que el rol no puede usar y, si la pantalla
actual (`<body data-modulo="...">`, igual al endpoint de Flask) no está
permitida, reemplaza el contenido por un estado "sin acceso" con los
componentes `admin-page-header`/`admin-card`/`admin-empty` de esta misma
sección. Es solo cosmético: la guardia real sigue siendo el 404 opaco de
`requiere_rol` en el backend. El rol logueado se muestra en el bloque de
usuario de la topbar (`#rol-usuario`).

`/dashboard` deja de pedir `/admin/usuarios` y `/admin/productos` (ambos
restringidos a GESTION_USUARIOS/GESTION_CATALOGO) y pasa a
`GET /admin/resumen` (`Rol.INTERNOS`, así que Gerencia y Especialista
también obtienen datos reales); agrega la tarjeta "Lotes por vencer (30
días)", y esa tarjeta y la de "Productos con bajo stock" enlazan a
`/alertas` (`.stat-card-link` en `static/css/dashboard.css`).

## Pantalla de inventario (S2-T7)

`/inventario` (HU05 salidas, HU06 lotes, HU08 ajustes) empieza con un
buscador de producto (`static/js/inventario.js`) que filtra en memoria la
lista de productos activos ya cargada (`GET /admin/productos?activo=true`,
una sola vez); no golpea la API en cada tecla. Al elegir un producto (clic
en el desplegable o `?producto=<id>` en la URL, usado por `/alertas`) se
pintan: sus datos y 3 botones de acción (ingreso de lote, salida, ajuste,
cada uno en su propio modal `admin-overlay`), tarjetas de stock
actual/lotes activos, y la tabla de lotes (badge de días para vencer,
mismo criterio que HU07: rojo si venció, naranja si ≤30 días), con un
enlace "Ver kardex de este producto" hacia `/kardex?producto=<id>`. El
bloque de acciones no encaja en ningún componente reutilizable de
`admin.css`, así que vive en `static/css/inventario.css` propio de esta
pantalla; el buscador de producto (`.admin-buscador-producto` /
`.admin-dropdown-resultados`) se movió a `admin.css` en la ampliación de
Sprint 2 (kardex) porque pasó a tener un segundo llamador (`/kardex`).

El modal "Registrar ingreso" (lote) pide también el costo unitario del
lote (prellenado con el `precio_costo` del producto, editable): el backend
lo usa para el costeo por promedio ponderado móvil (ver "Kardex valorizado"
más abajo) y devuelve el `costo_promedio` resultante, que se muestra en el
toast de éxito.

### Pantalla de kardex (S2 ampliación: HU22, RF16)

`/kardex` (`static/js/kardex.js`, `static/css/kardex.css`) es el historial
valorizado de movimientos de inventario, extraído de `/inventario` como
pantalla propia. Filtros: producto (mismo buscador con desplegable que
`/inventario`), marca (`GET /admin/marcas`), lote (se carga recién cuando
hay un producto elegido, vía `GET /admin/productos/<id>/lotes`), tipo de
movimiento y rango de fechas; los botones «Buscar»/«Limpiar» disparan la
consulta (elegir un producto del buscador también dispara la búsqueda de
inmediato, igual que hacía el kardex dentro de `/inventario`). La tabla
(paginada con `.admin-pagination`) trae Fecha, Producto, Lote, Tipo,
Motivo, Entrada, Salida, Costo unit., Costo total, Saldo (u), Saldo
valorizado y Usuario; entradas/salidas van en columnas separadas con el
mismo criterio que `_fila_exportacion` del backend (Ajuste positivo cuenta
como entrada, el resto como salida). Con un producto filtrado se muestra
una tarjeta resumen (stock actual, costo promedio, saldo valorizado)
tomada del movimiento más reciente (primera fila de la página 1). El botón
"Exportar a Excel" pide `GET /admin/kardex/exportar` con los mismos
filtros y arma la descarga con `fetch` → `blob` → `<a download>` (el JWT va
por header, no por query string, así que no se puede usar un `<a href>`
directo); el nombre del archivo sale de `Content-Disposition` si el
backend lo expone, o cae a `kardex-YYYY-MM-DD.xlsx`.

Dinero formateado con `formatearMoneda` (`admin-common.js`, S2 ampliación):
`S/ 1,234.50`, con separador de miles en inglés (`en-US`) porque los
locales `es-*` invierten los separadores.

## Pantalla de alertas (S2-T8)

`/alertas` (HU07) es una sola llamada, `GET /admin/alertas?dias=N`
(`static/js/alertas.js`, 30 por defecto, rango 1-365), con dos tablas:
"Stock bajo el mínimo" y "Lotes por vencer" (el backend ya los ordena por
fecha de vencimiento ascendente, así que los vencidos —badge rojo— quedan
primero de forma natural; los que vencen en 30 días o menos usan el badge
naranja, igual que en `/inventario`). Cada fila enlaza a
`/inventario?producto=<id>`, que preselecciona ese producto. Las tarjetas
de stock bajo/lotes por vencer del dashboard (S2-T6) también enlazan acá.

## Imagen de producto: `imagen_url` la resuelve el backend (S2 ampliación T6)

`static/js/productos.js` ya no resuelve por su cuenta la URL de la imagen
de un producto (esa función auxiliar del lado del cliente se eliminó). El
backend
guarda en `imagen` solo una ruta —de Cloudinary (`nubia/productos/...`) o
un nombre de archivo legacy— y arma la URL pública en un único lugar
(`app/services/imagenes.py:url_publica_imagen`), expuesta como
`imagen_url` en cada producto de `GET /admin/productos`. La miniatura de
la tabla (`celdaMiniatura`) y la vista previa del modal de edición usan
directamente `producto.imagen_url`; el frontend solo le aplica la
transformación de miniatura de Cloudinary (`c_fill,w_80,h_80/` insertado
después de `/upload/`, cuando la URL es de `res.cloudinary.com`) y el
`onerror` que cae al placeholder si la imagen no carga.

Al subir un archivo nuevo, `POST /admin/productos/imagen` devuelve
`{url, ruta, public_id}`: `ruta` es lo único que se guarda en el estado
que se envía como `imagen` del producto; `url` no se usa (la vista previa
inmediata tras elegir el archivo sale de `URL.createObjectURL`, antes de
que exista la subida). Si el usuario no toca la imagen al editar, se
reenvía el valor original de `producto.imagen` sin cambios; "Quitar
imagen" sigue enviando `null`.

## Correcciones en productos (S2-T9)

`cargarProductos()` en `static/js/productos.js` ahora descarta cualquier
respuesta que llegue después de que el propio buscador/filtro disparó una
llamada más nueva (contador de secuencia `secuenciaProductos`), para que
una respuesta lenta de un filtro anterior nunca pise el resultado del
filtro actual. `desactivarProducto`/`reactivarProducto` (y, en
`usuarios.js`/`marcas_categorias.js`, sus equivalentes) dejaron de usar
`confirm()` nativo: ver `confirmarAccion` en "Catálogo de componentes"
arriba.

## Convenciones de diseño

Decisión tomada el 23/09/2026 (T8–T9 de `odd/tasks/sprint-1-admin.md`): las
pantallas de Sprint 1 (`productos.html`, `marcas_categorias.html`,
`usuarios.html`) se construyeron primero con Bootstrap genérico y no se
parecían al panel que Abel diseñó en `legacy/`. Se derivó su sistema de
diseño desde `legacy/` (referencia canónica:
`legacy/templates/admin/clientes.html` + `legacy/static/css/admin/cliente.css`)
y se extrajo a un stylesheet compartido, `static/css/admin.css`, cargado en
`base.html` después de `dashboard.css`. Toda pantalla nueva —también las que
Abel no llegó a diseñar— debe usar estos componentes, no Bootstrap genérico.

### Paleta y tipografía

- Acento de contenido: `--pink` (`#E91E8C`) / `--pink-dark` (`#C5136F`) /
  `--pink-light` (`#FBEAF3`). Es el color de los títulos de página, el botón
  "Nuevo …" y el botón primario del modal. Distinto del magenta del sidebar
  (`--magenta`, `#E6007A`, ya definido en `dashboard.css`): Abel usa magenta
  para la marca (sidebar) y rosa para las acciones de contenido.
- Semántico: `--green`/`--green-light` (éxito/activo), `--orange`/
  `--orange-light` (advertencia/pendiente/bajo stock), `--red`/`--red-light`
  (peligro/inactivo/eliminar), `--purple`/`--purple-light` (acción neutra,
  ej. editar), `--gray-light` (neutro). Todas declaradas en el `:root` de
  `admin.css`.
- Texto y layout: reutiliza las variables que ya define `dashboard.css`
  (`--text`, `--text-muted`, `--border`, `--bg`, `--radius-lg/md/sm`);
  `admin.css` no las vuelve a declarar.
- Tipografía: `Sora` para títulos/h1-h6, `Inter` para el resto del cuerpo
  (cargadas por `base.html` desde Google Fonts). El login usa su propio par,
  `Fraunces` + `Poppins` (cargadas en `login.html`), porque no extiende
  `base.html`.

### Iconos

Dos sets, según la zona de la pantalla:

- **Bootstrap Icons** (`bi bi-*`, CDN cdnjs) para la cáscara: sidebar y
  topbar de `base.html`. Ya estaba así desde T4; no se toca.
- **Tabler Icons** (`ti ti-*`, versión `2.47.0`, cargado una sola vez en
  `base.html`) para todo el contenido de cada pantalla: título, tarjetas de
  estadística, buscador, tabla, badges, botones de acción, modal y toast.
  Así se ve en `legacy/templates/admin/clientes.html`. El CDN es
  jsdelivr (`@tabler/icons-webfont@2.47.0`), no cdnjs: la URL de cdnjs que
  usa `legacy/` (`cdnjs.cloudflare.com/ajax/libs/tabler-icons/2.47.0/...`)
  devuelve 404 desde que cdnjs reestructuró el paquete (verificado
  23/09/2026); como `legacy/` nunca se ejecuta, ese enlace roto no se había
  notado hasta ahora.

### Namespacing (obligatorio)

Todas las clases de `admin.css` usan el prefijo `admin-`. Bootstrap sigue
cargado (utilidades `d-*`, `table-responsive`, `nav-tabs`, grid, y pantallas
que todavía no migran), así que los nombres originales de Abel que chocan
con un componente de Bootstrap se prefijaron en vez de sobrescribirse:
`.modal` → `.admin-modal`, `.toast` → `.admin-toast`, `.badge` →
`.admin-badge`, `.card` → `.admin-card`. También se evitó `.overlay` a
secas porque `dashboard.css` ya lo usa para el overlay móvil del sidebar
(`.overlay`/`.overlay.show`); el overlay de modal es `.admin-overlay`. Nunca
reutilizar un componente Bootstrap (`.modal`, `.toast` de Bootstrap, tablas
`.table`) para una pantalla de administración: usar siempre el equivalente
`admin-*`.

De paso se corrigió un choque de nombres preexistente (no de `admin.css`,
pero del mismo tipo): `dashboard.css` definía `.nav-link` sin escopar para
el sidebar, y esa clase se filtraba a las pestañas Bootstrap
(`.nav-tabs .nav-link`) de "Marcas y categorías", dejando la pestaña
inactiva casi invisible (texto blanco sobre blanco). Ahora es
`.sidebar-nav .nav-link`.

### `/dashboard` es la excepción: usa las tarjetas de Abel, no `admin-stat-card`

`/dashboard` (T11 de `odd/tasks/sprint-1-admin.md`) reconstruye
`legacy/templates/dashboard.html` tal cual, así que sus tarjetas de
estadística son `.stat-card` con `.stat-magenta|amber|mint|violet`
(`static/css/dashboard.css`, ya cargado en `base.html`), no
`.admin-stat-card` de esta sección. Son dos sistemas de tarjetas
distintos y conviven a propósito: las pantallas CRUD (productos, marcas y
categorías, usuarios) usan `admin-stat-card` sobre el acento rosa de esta
sección; el panel de control conserva el diseño original de Abel. No
migrar `/dashboard` a `admin-stat-card` ni migrar las pantallas CRUD a
`.stat-card`.

### Catálogo de componentes

Encabezado de página:

```html
<div class="admin-page-header">
  <div class="admin-page-title">
    <h1><i class="ti ti-box-seam"></i> Título</h1>
    <p>Descripción breve de la pantalla.</p>
  </div>
  <div class="admin-page-actions">
    <button type="button" class="admin-btn-new" id="btn-nuevo-x"><i class="ti ti-plus"></i> Nuevo x</button>
  </div>
</div>
```

Buscador y filtros:

```html
<div class="admin-toolbar">
  <div class="admin-search">
    <i class="ti ti-search"></i>
    <input type="text" placeholder="Buscar…">
  </div>
  <div class="admin-filters">
    <select><option value="">Todos los estados</option></select>
  </div>
</div>
```

Tarjetas de estadística (calculadas siempre a partir de la lista ya cargada
en memoria, no con una llamada aparte a la API): `.admin-stats` (grid de 4
columnas; usar `.admin-stats-3`/`.admin-stats-2` si la pantalla solo tiene 3
o 2 tarjetas) con una `.admin-stat-card` por métrica, coloreada con
`.admin-stat-pink|orange|green|purple|red`:

```html
<div class="admin-stats">
  <div class="admin-stat-card admin-stat-pink">
    <div class="ic"><i class="ti ti-box-seam"></i></div>
    <p class="num" id="stat-total">0</p>
    <p class="lbl">Total</p>
  </div>
</div>
```

Tabla:

```html
<div class="admin-card">
  <div class="admin-card-head">
    <h2>Listado</h2>
    <span id="contador-x">0 resultados</span>
  </div>
  <div class="table-responsive">
    <table>
      <thead><tr><th>Columna</th><th style="text-align:right;">Acciones</th></tr></thead>
      <tbody id="tabla-x"><tr><td colspan="2" class="admin-empty">Cargando…</td></tr></tbody>
    </table>
  </div>
</div>
```

Badge de estado (helper `badgeEstado(activo)` en `admin-common.js`, no
armar el HTML a mano):

```html
<span class="admin-badge admin-badge-success"><i class="ti ti-circle-check"></i>Activo</span>
```

Botones de acción por fila:

```html
<div class="admin-actions-cell">
  <button type="button" class="admin-icon-btn admin-icon-btn-edit" title="Editar"><i class="ti ti-edit"></i></button>
  <button type="button" class="admin-icon-btn admin-icon-btn-delete" title="Eliminar"><i class="ti ti-trash"></i></button>
</div>
```

Modal con formulario (`admin-overlay` es el fondo, `admin-modal` la
tarjeta; se abre/cierra con `mostrarModal(id)`/`ocultarModal(id)` de
`admin-common.js`, nunca con `bootstrap.Modal`; hacer clic fuera de
`.admin-modal` también cierra, ya está resuelto de forma genérica en
`admin-common.js`):

```html
<div class="admin-overlay" id="modal-x">
  <div class="admin-modal">
    <div class="admin-modal-icon admin-modal-icon-edit"><i class="ti ti-edit"></i></div>
    <h3 id="modal-x-titulo">Nuevo x</h3>
    <p class="admin-desc">Descripción breve.</p>
    <form id="form-x">
      <div class="admin-form-error d-none" id="x-form-error"></div>
      <div class="admin-field">
        <label for="x-nombre">Nombre</label>
        <input type="text" id="x-nombre" required>
      </div>
      <div class="admin-modal-actions">
        <button type="button" class="admin-btn-secondary" id="x-modal-cancelar">Cancelar</button>
        <button type="submit" class="admin-btn-primary">Guardar</button>
      </div>
    </form>
  </div>
</div>
```

Toast: uno solo por documento, ya declarado en `base.html`
(`#admin-toast`); nunca crear un `.admin-toast` por pantalla. Se dispara con
`mostrarToast(mensaje, 'exito' | 'error')` de `admin-common.js`.

Confirmación (S2-T9): un solo modal por documento, ya declarado en
`base.html` (`#admin-confirmacion`), reemplazo del `confirm()` nativo del
navegador en toda la app (desactivar/reactivar producto o usuario, eliminar
marca o categoría). Se dispara con `confirmarAccion({ titulo, mensaje,
textoConfirmar, peligroso })` de `admin-common.js`, que devuelve una
`Promise<boolean>` (`true` si el usuario confirma). `peligroso` (por
defecto `true`) pinta el ícono y el botón de aceptar en rojo
(`admin-modal-icon-warn` / `admin-btn-danger`); en `false` usa los tonos
neutros del modal de edición (`admin-modal-icon-edit`), útil para acciones
no destructivas como reactivar. Nunca usar `confirm()`/`alert()` nativos en
una pantalla de administración.

```js
const confirmado = await confirmarAccion({
  titulo: 'Desactivar producto',
  mensaje: '¿Desactivar este producto? Dejará de mostrarse en el catálogo público.',
  textoConfirmar: 'Desactivar',
});
if (!confirmado) return;
```

Estado vacío: `<td class="admin-empty"><i class="ti ti-mood-empty"></i>Mensaje…</td>` dentro de la fila de la tabla.

### Reglas

- Toda pantalla extiende `base.html`; ninguna pantalla de administración
  arma su propio `<head>`/sidebar (excepción: `login.html`, que es standalone
  a propósito, igual que en `legacy/`).
- Los datos siempre se piden con `apiFetch` (`static/js/api.js`); ninguna
  pantalla llama a `fetch` directo salvo `auth.js` (login, antes de tener
  token).
- Todo valor que venga de la API se inserta con `escaparHtml` o
  `textContent`, nunca interpolado crudo en un template string.
- No usar tablas, modales o toasts genéricos de Bootstrap en una pantalla
  de administración; usar siempre los componentes `admin-*` de esta
  sección. Las utilidades de Bootstrap (`d-none`, `table-responsive`,
  `nav-tabs`, grid `row`/`col-*`) sí se pueden seguir usando.
- El JS de cada pantalla vive en `static/js/<pantalla>.js`; lo compartido
  entre pantallas (escapado, debounce, `llenarSelect`, `badgeEstado`,
  `mostrarToast`, `mostrarModal`/`ocultarModal`) vive en
  `static/js/admin-common.js`, nunca duplicado por pantalla.

### Cómo crear una pantalla nueva

1. Crear `templates/<pantalla>.html` extendiendo `base.html`, con
   `admin-page-header` → (opcional) `admin-toolbar` → (opcional)
   `admin-stats` → `admin-card` con la tabla, y los `admin-overlay` de sus
   modales al final del bloque `contenido`.
2. Agregar la ruta en `app.py` y el link correspondiente en el sidebar de
   `base.html` (con la clase `active` condicionada a `request.endpoint`).
3. Crear `static/js/<pantalla>.js`: cargar datos con `apiFetch` al
   `DOMContentLoaded`, pintar la tabla y las tarjetas de estadística desde
   la lista ya cargada, usar `mostrarModal`/`ocultarModal` para el CRUD y
   `mostrarToast` para el resultado. Cargar `admin-common.js` antes que el
   JS de la pantalla en `{% block scripts %}`.
4. Si la pantalla necesita un estilo que no es reutilizable (no encaja en
   ningún componente de `admin.css`), va en un `static/css/<pantalla>.css`
   propio, cargado desde `{% block estilos %}`; no agregar reglas de una
   sola pantalla a `admin.css`.

## Idioma del proyecto

Decisión del equipo (24/09/2026): todo lo que se escribe para el proyecto va en
**español neutro**, tuteando ("tú", nunca voseo):

- **Mensajes de commit**: se mantiene el prefijo de Conventional Commits en
  inglés (`feat:`, `fix:`, `docs:`, `refactor:`, `style:`, `chore:`), porque
  es un estándar, pero la descripción va en español y en modo imperativo o
  descriptivo corto. Ejemplo: `feat: agrega el registro de citas`,
  `fix: evita que el stock quede negativo en los ajustes`.
- **Títulos y descripciones de pull requests**, READMEs, `CLAUDE.md`,
  documentos de tareas (`odd/tasks/*.md`), comentarios del código y textos
  de la interfaz: en español.
- Los identificadores del código siguen la convención que ya usa el repo
  (nombres en español como `crear_producto`, `cargarProductos`).
- Los commits anteriores al 24/09/2026 están en inglés y **no se
  reescriben**: cambiarlos obligaría a reescribir la historia de ramas
  compartidas. El mensaje automático de GitHub al mergear ("Merge pull
  request #N from…") tampoco se modifica.
