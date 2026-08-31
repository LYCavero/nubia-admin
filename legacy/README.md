# Legacy — pantallas administrativas del monolito Flask

Copia fiel de las pantallas administrativas tal como existen en el repositorio
del backend a la fecha de este commit. **No se elimino nada del origen**: esto
es una replica para dejar constancia del punto de partida.

Origen: `Integrador-software-Sistema-ecommerce`, commit `c2f8d70`,
remoto `abelmendozaanthony/Integrador-software-Sistema-ecommerce`.

Este codigo no se ejecuta en este repositorio. Son plantillas Jinja2 que
dependen del servidor Flask. Sirven como especificacion visual y funcional
para reconstruir el panel con el stack que se decida.

## Mapa de pantallas

| Ruta original | Plantilla | Hoja de estilos | Lineas |
|---|---|---|---|
| `/login` | `templates/inicio_sesion.html` | `css/inicio_sesion.css` | 195 |
| `/dashboard` | `templates/dashboard.html` | `css/dashboard.css` | 381 |
| `/admin/clientes` | `templates/admin/clientes.html` | `css/admin/cliente.css` | 400 |
| `/admin/citas` | `templates/admin/citas.html` | `css/admin/citas.css` | 695 |

## Datos que consume cada pantalla

Lo que el backend entrega hoy a cada plantilla. Al reconstruir el panel, estos
son los campos que la API tendra que exponer.

### `/login`
Recibe por formulario `usuario` (email o nombre) y `contrasena`. El backend
valida contra `usuarios.password_hash` y abre sesion.

### `/dashboard`
| Variable | Origen |
|---|---|
| `usuarios_count` | total de filas en `usuarios` |
| `clientes_count` | usuarios con `id_rol = 2` |
| `admins_count` | usuarios con `id_rol = 1` |
| `citas_count` | total de filas en `citas` |
| `total_productos` | total de filas en `productos` |
| `ingresos_totales` | suma de `pagos_transacciones.monto` |
| `citas` | listado completo de citas |
| `nombre_usuario` | nombre del usuario en sesion |

### `/admin/citas`
| Variable | Origen |
|---|---|
| `citas` | listado completo de citas |

### `/admin/clientes`
No recibe datos del backend. La plantilla es estatica: las filas de clientes
estan escritas a mano en el HTML y todavia no se consultan de la base de datos.
Las unicas expresiones Jinja que usa son `url_for`.

## Dependencias externas

Bootstrap se carga desde CDN, no hay archivos vendorizados:

- Bootstrap 5.3.3
- Bootstrap Icons 1.11.3

**Referencia rota detectada**: `admin/clientes.html` enlaza ademas
`url_for('static', filename='css/bootstrap.min.css')`, un archivo local que no
existe en el repositorio. Es inofensivo porque Bootstrap ya llega por CDN en la
misma plantilla, pero produce un 404 en cada carga. Conviene eliminar esa linea
al reconstruir la pantalla.

## Imagenes

| Archivo | Usado en |
|---|---|
| `static/img/logo.png` | `inicio_sesion.html` |
| `static/img/descarga.jpg` | `dashboard.html` |
