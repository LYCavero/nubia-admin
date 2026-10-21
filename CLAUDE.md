# CLAUDE.md — Panel administrativo (`nubia-admin`)

Panel interno de Nubia en Flask + Jinja2: productos, marcas y categorías, inventario, kardex,
alertas y usuarios. Cómo funciona, sus pantallas, los permisos por rol y sus pendientes están en
[`docs/`](docs/README.md). Este archivo solo tiene las reglas para trabajar en el código.

## Dónde va cada cosa

- **Convenciones y reglas de trabajo**: este archivo.
- **Cómo funciona el panel** (pantallas, endpoints que usa, roles, componentes): `docs/`. Si un
  cambio agrega o cambia una pantalla, un endpoint que se llama o un permiso, se actualiza
  `docs/pantallas.md` o `docs/roles-y-permisos.md` en el mismo commit.
- **Planes y tareas en curso**: `odd/tasks/`.
- **Instalación y variables de entorno**: `README.md`.

## Arquitectura (obligatoria)

- **El panel nunca accede a la base de datos.** Todo dato sale de la API del backend.
- **Flask solo arma la cáscara**: plantilla base, barra lateral y cabecera. `app.py` es un único
  archivo en la raíz, sin paquete `app/`, y no pide datos a la API.
- **Los datos los pide el navegador** con `fetch`, siempre a través de `apiFetch`
  (`static/js/api.js`). Ninguna pantalla llama a `fetch` directo, salvo `auth.js` en el login.
- **El token JWT vive en `localStorage`** y viaja como `Authorization: Bearer <token>`.
- La URL de la API sale de `API_BASE_URL` y llega al JS por `<meta name="api-base-url">`; ningún
  script la escribe a mano.
- Qué ve cada rol se declara solo en `MODULOS_POR_ROL` (`static/js/shell.js`), espejo de los
  permisos del backend. Es comodidad visual: la protección real está en la API.

## Diseño (obligatorio)

Antes de crear, cambiar o revisar una pantalla, lee [`docs/diseno.md`](docs/diseno.md): fuentes
(solo Sora y Fraunces), colores (un solo magenta), variables de `static/css/tokens.css`, logo y
componentes. Ningún CSS declara un nombre de fuente ni un color de marca directamente: siempre
`var(--...)`. La guía es la misma que la de `nubia-web`.

Los componentes `admin-*` del panel, con su HTML listo para copiar, están en
[`docs/componentes.md`](docs/componentes.md). Si algo de ese catálogo choca con la guía, manda la
guía.

### Componentes nuevos

Antes de crear un componente (un tipo de botón, tarjeta, barra, aviso, panel, etc.):

1. **Busca si ya existe** en `docs/diseno.md` (sección 6), en `docs/componentes.md` o en
   `static/css/admin.css`. Si existe, úsalo; no hagas una variante parecida.
2. **Si no existe, defínelo primero en la guía**: agrega su descripción a la sección 6 de
   `docs/diseno.md` (tamaños, colores, bordes y estados usando las variables). En este repo solo
   se edita esta copia, pero el mismo cambio tiene que llegar a `nubia-web/docs/diseno.md`, para
   que las dos webs lo compartan.
3. **Después impleméntalo** solo con las variables de `static/css/tokens.css`. Si se repite en más
   de una pantalla, va como clase `admin-*` en `static/css/admin.css` y se agrega a
   `docs/componentes.md`.
4. Si necesitas un valor que no está en las variables (un color, un radio, una sombra), agrégalo
   primero a `tokens.css` y a la sección 1 de la guía; no lo escribas suelto en el CSS.

Lo mismo vale al integrar pantallas hechas fuera de este repositorio: pasan por la revisión de la
sección 9 de la guía antes de entrar.

## Reglas de la interfaz

- **Prefijo `admin-`**: todas las clases de `admin.css` lo llevan, porque Bootstrap sigue cargado
  y sus `.modal`, `.toast`, `.badge` y `.card` chocarían. No se usan modales, avisos ni tablas de
  Bootstrap en una pantalla del panel; sus utilidades (`d-none`, `table-responsive`, `nav-tabs`,
  grilla `row`/`col-*`) sí.
- Todo valor que venga de la API se inserta con `escaparHtml` o `textContent`, nunca crudo dentro
  de un template string.
- Nunca se usan `confirm()` ni `alert()` del navegador: se usa `confirmarAccion` y
  `mostrarToast`.
- Lo que comparten varias pantallas (escapado, `debounce`, `llenarSelect`, `badgeEstado`,
  `mostrarToast`, `mostrarModal`/`ocultarModal`, `confirmarAccion`, `formatearMoneda`) vive en
  `static/js/admin-common.js`, nunca copiado en cada pantalla.
- El panel de control usa sus propias tarjetas (`.stat-card`); el resto de las pantallas usa
  `.admin-stat-card`. No se migra una a la otra.
- Todo elemento con el que se interactúa tiene un nombre accesible: los modales llevan
  `role="dialog"` y `aria-labelledby` apuntando a su título; los botones de solo ícono y los
  filtros sin etiqueta visible, `aria-label`; los íconos decorativos, `aria-hidden="true"`. Los
  recorridos de `pruebas/` encuentran los elementos por ese nombre.

### Cómo crear una pantalla nueva

1. Crear `templates/<pantalla>.html` extendiendo `base.html`, con `admin-page-header` →
   (opcional) `admin-toolbar` → (opcional) `admin-stats` → `admin-card` con la tabla, y los
   `admin-overlay` de sus modales al final del bloque `contenido`.
2. Agregar la ruta en `app.py` y el enlace en la barra lateral de `base.html`, con `data-modulo`
   igual al nombre de la ruta y la clase `active` según `request.endpoint`. Agregar la pantalla a
   `MODULOS_POR_ROL` en `shell.js`.
3. Crear `static/js/<pantalla>.js`: en `DOMContentLoaded`, esperar
   `accesoPermitido.then((permitido) => { if (!permitido) return; … })` y recién ahí pedir los
   datos con `apiFetch`, pintar la tabla
   y las tarjetas con la lista ya cargada, usar `mostrarModal`/`ocultarModal` para crear o editar y
   `mostrarToast` para el resultado. En `{% block scripts %}`, cargar `admin-common.js` antes que
   el JS de la pantalla.
4. Si la pantalla necesita un estilo que no es reutilizable, va en su propio
   `static/css/<pantalla>.css`, cargado desde `{% block estilos %}`; no se agregan reglas de una
   sola pantalla a `admin.css`.
5. Documentar la pantalla en `docs/pantallas.md` y, si cambia permisos, en
   `docs/roles-y-permisos.md`. Agregar su captura a `pruebas/recorridos/test_capturas_docs.py`
   y referenciarla en "Cómo se ve" de `docs/pantallas.md`.

## Verificación

Los **recorridos del panel** (`pruebas/`, descritos en `docs/recorridos.md`) prueban el panel
como lo usaría el personal: iniciar sesión, buscar y filtrar, crear y editar en los modales,
mover el inventario, exportar el kardex, en escritorio y en celular. Corren contra la base de
prueba (`aruma_db_test`) y un backend propio en `:5074`, nunca contra la base de desarrollo ni el
backend de `:5050`. Los comandos están en el `README.md`.

- Antes de un commit que toque plantillas, CSS o JS, corre los recorridos en modo rápido. Si
  cambias cómo se comporta una pantalla, **primero** actualiza su recorrido en
  `docs/recorridos.md` y después el código del recorrido.
- Los recorridos buscan los elementos por su texto o su función (`pruebas/paginas/`), no por
  clases CSS: si cambias el nombre visible de un botón, un campo o el título de un modal,
  corrígelo en ese archivo. Los íconos decorativos llevan `aria-hidden="true"` para que no se
  mezclen con el nombre del botón.
- Cada paso revisa además que ningún texto quede cortado (etiquetas partidas en filas de dos
  columnas, selectores o botones que cortan su texto). Si un recorrido falla por eso, se arregla
  el diseño, no la prueba.
- Para **ver** cómo se comporta una pantalla, usa el modo demostración, que va más lento, con la
  ventana visible y graba video.
- Se verifica por comportamiento: ninguna pantalla muestra errores en la consola ni pide archivos
  que respondan 4xx o 5xx, salvo los que el recorrido declara que espera.

## Plantillas

- Herencia obligatoria: toda pantalla hace `{% extends "base.html" %}` y no arma su propio
  `<head>` ni su barra lateral. La única excepción es `login.html`, que es independiente.
- `base.html` y `login.html` cargan `tokens.css` antes que cualquier otro CSS y el enlace único de
  fuentes de la guía.

## `legacy/`

Copia de las pantallas originales del monolito. Es solo referencia visual y funcional: no se
modifica ni se ejecuta.

## Antes de abrir un PR

1. Corre `/nubia-doc-commit` (`.claude/commands/nubia-doc-commit.md`) sobre los commits de la
   rama. Deja `docs/` al día y registra la rama en `docs/commits-documentados.md`. Esa
   actualización va como último commit propio de la rama.
2. Corre los recorridos en modo rápido y, si cambió algo visible, regenera las capturas (paso 4 del comando).
3. Publica la rama e integra la base con un merge explícito, nunca con rebase:

   ```bash
   git push -u origin <rama>
   git pull --no-ff origin main
   git push
   ```

   Publicar primero deja el merge como commit propio en el PR: muestra que la rama se puso al
   día con `main`. Si hay conflictos, se resuelven, se commitea el merge y se vuelve a publicar.
4. Abre el PR hacia `main` con un título en Conventional Commits y la descripción en español:
   qué cambia, cómo se probó y capturas si cambió algo visible. El merge lo decide el equipo.

## Secretos

Nunca se versionan: van en `.env`, y toda variable nueva se agrega a `.env.example` sin su valor.

## Idioma del proyecto

Todo lo que se escribe para el proyecto va en **español neutro**, tuteando ("tú", nunca voseo):

- **Commits**: prefijo de Conventional Commits en inglés (`feat:`, `fix:`, `docs:`, `refactor:`,
  `style:`, `chore:`) y descripción en español, corta. Ejemplo: `feat: agrega el registro de citas`.
- Títulos y descripciones de pull requests, README, documentación, tareas, comentarios del código
  y textos de la interfaz: en español.
- Los identificadores siguen la convención del repo: nombres en español como `crear_producto` o
  `cargarProductos`.
- Los commits anteriores al cambio de idioma están en inglés y no se reescriben; tampoco el mensaje
  automático de GitHub al mergear un pull request.
