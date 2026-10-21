# Pantallas del panel

Todas las pantallas, salvo el login, extienden `templates/base.html` y cargan su propio
`static/js/<pantalla>.js`. Los endpoints son de la API `/api/v1`. La columna "Quién la ve" sigue
el mapa de [roles-y-permisos.md](roles-y-permisos.md).

## Resumen

| Pantalla | Ruta | Quién la ve | Endpoints |
|---|---|---|---|
| Login | `/login` | Cualquiera | `POST /auth/admin/login` |
| Panel de control | `/dashboard` (`/` redirige acá) | Todos los roles internos | `GET /auth/me`, `GET /admin/resumen` |
| Productos | `/productos` | Administrador, Personal | `GET /admin/categorias`, `GET /admin/marcas`, `GET /admin/productos`, `POST /admin/productos`, `PUT /admin/productos/<id>`, `DELETE /admin/productos/<id>`, `POST /admin/productos/imagen` |
| Marcas y categorías | `/marcas-categorias` | Administrador, Personal | `GET`, `POST /admin/marcas`; `PUT`, `DELETE /admin/marcas/<id>`; lo mismo con `/admin/categorias` |
| Inventario | `/inventario` | Administrador, Personal | `GET /admin/productos?activo=true`, `GET /admin/productos/<id>`, `GET /admin/productos/<id>/lotes`, `POST /admin/lotes`, `POST /admin/inventario/salidas`, `POST /admin/inventario/ajustes` |
| Kardex | `/kardex` | Administrador, Personal | `GET /admin/productos?activo=true`, `GET /admin/marcas`, `GET /admin/productos/<id>/lotes`, `GET /admin/kardex`, `GET /admin/kardex/exportar` |
| Alertas | `/alertas` | Administrador, Personal | `GET /admin/alertas?dias=N` |
| Usuarios | `/usuarios` | Administrador | `GET /admin/roles`, `GET /admin/usuarios`, `POST /admin/usuarios`, `PUT /admin/usuarios/<id>`, `DELETE /admin/usuarios/<id>` |

Todas las pantallas que extienden `base.html` llaman además a `GET /auth/me` para mostrar el
nombre, el correo y el rol en la cabecera y para aplicar los permisos.

## Login

Pantalla independiente (no extiende `base.html`). Pide correo y contraseña y guarda el token. Los
enlaces "¿Olvidaste tu contraseña?" y "Solicita tu acceso", la casilla "Recordar mis datos" y los
botones de redes sociales se ven, pero están deshabilitados porque no tienen función detrás.

## Panel de control

- Siete tarjetas con datos de `GET /admin/resumen`: usuarios, clientes, administradores, total de
  productos, productos activos, productos con bajo stock y lotes por vencer (30 días).
- Las tarjetas de bajo stock y de lotes por vencer son enlaces a `/alertas`.
- Saludo con el nombre del usuario, un bloque de reporte semanal y un calendario del mes actual.
  El calendario no muestra citas: la API todavía no tiene agenda (ver
  [pendientes.md](pendientes.md)).
- Usa las tarjetas propias del panel (`.stat-card` de `dashboard.css`), no `admin-stat-card`
  (ver [componentes.md](componentes.md)).

## Productos

- Listado con búsqueda y filtros por categoría, marca y estado (parámetros `q`, `id_categoria`,
  `id_marca`, `activo`). Si llega tarde la respuesta de una búsqueda anterior, se descarta para
  que no pise el resultado de la búsqueda actual.
- Tarjetas de totales, activos, inactivos y bajo stock, calculadas con la lista ya cargada.
- Crear y editar en un modal. Desactivar (`DELETE`) y reactivar (`PUT` con `activo: true`) piden
  confirmación con el modal del sistema.
- **Imagen**: el backend guarda en `imagen` solo una ruta (de Cloudinary o un nombre de archivo
  antiguo) y devuelve la URL pública lista en `imagen_url`. El panel muestra `imagen_url`; si es
  de Cloudinary, le agrega la transformación de miniatura (`c_fill,w_80,h_80/`) para la tabla. Si
  la imagen no carga, muestra el marcador "sin imagen".
- Al elegir un archivo nuevo, la vista previa sale del archivo local. Al guardar, se sube con
  `POST /admin/productos/imagen`, que devuelve `{url, ruta, public_id}`, y en el producto se
  guarda solo `ruta`. Si no se toca la imagen al editar, se reenvía la ruta original; "Quitar
  imagen" envía `null`.

## Marcas y categorías

Dos pestañas, una por entidad, cada una con su tabla, su modal de crear o editar y la opción de
eliminar con confirmación. Tarjetas con el total de marcas y de categorías.

## Inventario

- Empieza con un buscador de producto que filtra en el navegador la lista de productos activos,
  cargada una sola vez (no llama a la API en cada tecla).
- Al elegir un producto (en el desplegable o con `?producto=<id>` en la URL, que usa `/alertas`)
  se muestran sus datos, su stock y sus lotes, y tres acciones, cada una en su modal:
  - **Registrar ingreso** de un lote. Pide también el costo unitario (viene con el precio de
    costo del producto y se puede cambiar). La API lo usa para el costo promedio ponderado y
    devuelve el `costo_promedio` nuevo, que aparece en el aviso de éxito.
  - **Registrar salida**.
  - **Registrar ajuste**.
- Tabla de lotes con una etiqueta de días para vencer: roja "Vencido" si ya venció, naranja si
  vence en 30 días o menos.
- Enlace "Ver kardex de este producto" a `/kardex?producto=<id>`.

## Kardex

Historial valorizado de los movimientos de inventario.

- Filtros: producto (mismo buscador que en inventario), marca, lote (se carga cuando hay un
  producto elegido), tipo de movimiento y rango de fechas. "Buscar" y "Limpiar" disparan la
  consulta; elegir un producto también.
- Tabla paginada con fecha, producto, lote, tipo, motivo, entrada, salida, costo unitario, costo
  total, saldo en unidades, saldo valorizado y usuario. Un ajuste positivo cuenta como entrada; el
  resto, como salida (el mismo criterio que la exportación del backend).
- Con un producto filtrado aparece una tarjeta con su stock, su costo promedio y su saldo
  valorizado, tomados del movimiento más reciente, y se oculta la columna de producto.
- **Exportar a Excel** pide `GET /admin/kardex/exportar` con los mismos filtros. Como el token va
  en la cabecera, no se puede usar un enlace directo: se descarga con `fetch` y se guarda como
  archivo. El nombre sale de `Content-Disposition` si el navegador lo deja leer; si no, es
  `kardex-AAAA-MM-DD.xlsx`.
- Los montos se muestran con `formatearMoneda` (`admin-common.js`): `S/ 1,234.50`, con formato
  `en-US` porque los formatos en español invierten los separadores.

## Alertas

Una sola llamada, `GET /admin/alertas?dias=N` (30 por defecto; acepta de 1 a 365), con dos
tablas: "Stock bajo el mínimo" y "Lotes por vencer". Los lotes llegan ordenados por fecha de
vencimiento, así que los vencidos (etiqueta roja) quedan primero; los que vencen en 30 días o
menos llevan la etiqueta naranja. Cada fila enlaza a `/inventario?producto=<id>`.

## Usuarios

Listado con búsqueda y filtros por rol y estado (parámetros `q`, `id_rol`, `activo`), tarjetas de
totales, modal de crear o editar, y desactivar o reactivar con confirmación. El listado incluye
todas las cuentas, también las de clientes de la tienda.

## Cómo se ve

Capturas a 1440 px con los datos de la base de prueba. Se regeneran con el paso 4 de
`/nubia-doc-commit` (ver "Capturas" en [README.md](README.md)).

### Login

![Login](assets/pantallas/01-login.png)

### Panel de control

![Panel de control](assets/pantallas/02-panel-de-control.png)

### Productos

![Productos](assets/pantallas/03-productos.png)

### Productos: modal "Nuevo producto"

![Productos: modal "Nuevo producto"](assets/pantallas/04-productos-nuevo.png)

### Marcas y categorías

![Marcas y categorías](assets/pantallas/05-marcas-y-categorias.png)

### Inventario

![Inventario](assets/pantallas/06-inventario.png)

### Inventario: modal "Registrar ingreso de lote"

![Inventario: modal "Registrar ingreso de lote"](assets/pantallas/07-inventario-ingreso-de-lote.png)

### Kardex

![Kardex](assets/pantallas/08-kardex.png)

### Alertas

![Alertas](assets/pantallas/09-alertas.png)

### Usuarios

![Usuarios](assets/pantallas/10-usuarios.png)

## `legacy/`

Copia de las pantallas que Abel diseñó dentro del monolito original (login, panel de control,
clientes y citas). No se ejecuta en este repositorio: es la referencia visual y funcional de la
que salieron estas pantallas y los componentes de `static/css/admin.css`. Ver `legacy/README.md`.
