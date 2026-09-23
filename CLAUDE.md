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
