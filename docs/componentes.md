# Componentes del panel

Los componentes de las pantallas viven en `static/css/admin.css` (clases `admin-*`) y siguen la
[guía de diseño](diseno.md): sus medidas y estados están en la sección 6 de la guía y sus colores,
radios y sombras salen de `static/css/tokens.css`. Si algo de este catálogo no coincide con la
guía, manda la guía.

Las funciones de JavaScript que se nombran acá están en `static/js/admin-common.js`.

## Archivos de estilo

| Archivo | Qué tiene |
|---|---|
| `tokens.css` | Variables de la guía: fuentes, colores, radios, sombras, espacios. Se carga primero |
| `dashboard.css` | Barra lateral, cabecera, layout y las tarjetas del panel de control. Sus variables (`--text`, `--border`, `--radius-*`…) son alias de los tokens |
| `admin.css` | Componentes `admin-*` de todas las pantallas. Sus variables `--pink*`, `--green`, `--orange`, `--red` también son alias de los tokens |
| `<pantalla>.css` | Estilos que solo usa una pantalla (`productos.css`, `inventario.css`, `kardex.css`) |
| `login.css` | El login, que no extiende `base.html` |

Colores de estado: verde (`--green`, éxito o activo), naranja (`--orange`, aviso, pendiente o bajo
stock) y rojo (`--red`, error, inactivo o eliminar), cada uno con su fondo suave (`-light`). El
violeta (`--purple`) y los colores ámbar, menta y violeta del panel de control solo van en
tarjetas de indicador, gráficos y etiquetas de estado; nunca en botones ni títulos.

## Íconos

- **Bootstrap Icons** (`bi bi-*`) en la barra lateral y la cabecera de `base.html`.
- **Tabler Icons** (`ti ti-*`, versión 2.47.0, desde jsdelivr) en el contenido de cada pantalla:
  título, tarjetas, buscador, tabla, etiquetas, botones, modales y avisos. Se usa jsdelivr porque
  cdnjs ya no sirve esa versión (responde 404).

## Nombres con prefijo `admin-`

Bootstrap sigue cargado para sus utilidades (`d-none`, `table-responsive`, `nav-tabs`, la grilla
`row`/`col-*`). Por eso los componentes que chocarían con los de Bootstrap llevan prefijo:
`.admin-modal`, `.admin-toast`, `.admin-badge`, `.admin-card`, y el fondo del modal es
`.admin-overlay` (`.overlay` a secas es el fondo oscuro de la barra lateral en celular). Nunca se
usan los modales, avisos ni tablas `.table` de Bootstrap en una pantalla del panel.

Por la misma razón, el estilo de los enlaces de la barra lateral está limitado a
`.sidebar-nav .nav-link`, para no afectar a las pestañas `.nav-tabs .nav-link`.

## Dos tipos de tarjeta de indicador

- El **panel de control** usa `.stat-card` con `.stat-magenta`, `.stat-amber`, `.stat-mint` o
  `.stat-violet` (de `dashboard.css`), el diseño original de Abel.
- Las **demás pantallas** usan `.admin-stat-card` (de `admin.css`).

Conviven a propósito: no se migra una a la otra.

## Catálogo

### Cabecera de pantalla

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

`admin-btn-new` es el botón principal de la cabecera.

### Buscador y filtros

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

Un `<input type="date">` dentro de los filtros lleva la clase `admin-input-date`. Para buscar un
producto con desplegable de resultados se usa `.admin-buscador-producto` con
`.admin-dropdown-resultados` (lo usan inventario y kardex).

### Tarjetas de indicador

Se calculan con la lista ya cargada, sin otra llamada a la API. `.admin-stats` es una grilla de
4 columnas (`.admin-stats-3` o `.admin-stats-2` si hay 3 o 2 tarjetas). El color va con
`.admin-stat-pink`, `-orange`, `-green`, `-purple` o `-red`:

```html
<div class="admin-stats">
  <div class="admin-stat-card admin-stat-pink">
    <div class="ic"><i class="ti ti-box-seam"></i></div>
    <p class="num" id="stat-total">0</p>
    <p class="lbl">Total</p>
  </div>
</div>
```

### Tarjeta con tabla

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

Si la tabla se pagina, debajo va `.admin-pagination`. Estado vacío:
`<td class="admin-empty"><i class="ti ti-mood-empty"></i>Mensaje…</td>`.

### Etiqueta de estado

Se arma con `badgeEstado(activo)`, no a mano:

```html
<span class="admin-badge admin-badge-success"><i class="ti ti-circle-check"></i>Activo</span>
```

Variantes: `admin-badge-success`, `-warning`, `-danger`, `-neutral`.

### Botones de acción por fila

```html
<div class="admin-actions-cell">
  <button type="button" class="admin-icon-btn admin-icon-btn-edit" title="Editar"><i class="ti ti-edit"></i></button>
  <button type="button" class="admin-icon-btn admin-icon-btn-delete" title="Eliminar"><i class="ti ti-trash"></i></button>
</div>
```

También existe `admin-icon-btn-success` (por ejemplo, reactivar).

### Modal con formulario

`admin-overlay` es el fondo y `admin-modal` la tarjeta. Se abre y se cierra con
`mostrarModal(id)` y `ocultarModal(id)`, nunca con `bootstrap.Modal`. Hacer clic fuera del modal
también lo cierra.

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

Dos campos en una fila: `.admin-fields-row`. Texto de ayuda bajo un campo: `.admin-field-help`.

### Botones

| Clase | Variante de la guía |
|---|---|
| `admin-btn-primary`, `admin-btn-new` | Principal |
| `admin-btn-secondary` | Secundario |
| `admin-btn-danger` | Peligro |

### Aviso flotante

Hay uno solo por documento, ya declarado en `base.html` (`#admin-toast`); nunca se crea otro por
pantalla. Se muestra con `mostrarToast(mensaje, 'exito' | 'error')`.

### Confirmación

Reemplaza al `confirm()` del navegador en todo el panel. Hay un solo modal, ya declarado en
`base.html` (`#admin-confirmacion`). Se usa con `confirmarAccion({ titulo, mensaje,
textoConfirmar, peligroso })`, que devuelve una promesa con `true` si el usuario confirma.
`peligroso` vale `true` por defecto y pinta el ícono y el botón de aceptar como peligro; con
`false` usa los tonos del modal de edición (por ejemplo, para reactivar).

```js
const confirmado = await confirmarAccion({
  titulo: 'Desactivar producto',
  mensaje: '¿Desactivar este producto? Dejará de mostrarse en el catálogo público.',
  textoConfirmar: 'Desactivar',
});
if (!confirmado) return;
```

Nunca se usan `confirm()` ni `alert()` del navegador en una pantalla del panel.

### Otras funciones comunes

`escaparHtml`, `debounce`, `llenarSelect`, `formatearMoneda` (`S/ 1,234.50`) y
`mostrarErrorFormulario` / `ocultarErrorFormulario` (para el `.admin-form-error` de un modal).
