# Roles y permisos

El panel acepta cualquier rol interno: Administrador, Personal, Gerencia y Especialista. El rol
Cliente no puede iniciar sesión en el panel (la API lo rechaza en `POST /auth/admin/login`).

## Qué ve cada rol

| Pantalla | Administrador | Personal | Gerencia | Especialista |
|---|---|---|---|---|
| Panel de control | Sí | Sí | Sí | Sí |
| Productos | Sí | Sí | No | No |
| Marcas y categorías | Sí | Sí | No | No |
| Inventario | Sí | Sí | No | No |
| Kardex | Sí | Sí | No | No |
| Alertas | Sí | Sí | No | No |
| Usuarios | Sí | No | No | No |

Este mapa es el espejo de los grupos de permiso del backend (clase `Rol` en `app/models.py`):

- `INTERNOS` (los cuatro roles): panel de control, con `GET /admin/resumen`.
- `GESTION_CATALOGO` (Administrador y Personal): productos, marcas, categorías, inventario, kardex
  y alertas.
- `GESTION_USUARIOS` (solo Administrador): usuarios y roles.

## Cómo se aplica en el panel

- `MODULOS_POR_ROL`, en `static/js/shell.js`, es el **único lugar** del frontend que dice qué
  pantalla puede ver cada rol. Sus claves son el nombre de la ruta en Flask (`request.endpoint`),
  que `base.html` publica en `<body data-modulo="...">` y en cada enlace de la barra lateral.
- Después de `GET /auth/me`, `shell.js` muestra el rol en la cabecera, oculta los enlaces de la
  barra lateral que el rol no puede usar y, si la pantalla actual no está permitida, reemplaza el
  contenido por un aviso "Sin acceso".
- Cada pantalla espera la promesa `accesoPermitido` antes de pedir sus datos
  (`accesoPermitido.then((permitido) => { if (!permitido) return; … })`), para no llamar a
  endpoints que la API le va a negar.
- Esto es solo comodidad visual. **La protección real está en la API**: cada endpoint usa
  `requiere_rol` y responde 404 si el rol no tiene permiso.

## Agregar o cambiar un permiso

1. Cambiar primero el grupo de permiso en el backend.
2. Actualizar `MODULOS_POR_ROL` en `shell.js` para que coincida.
3. Actualizar la tabla de este documento y la columna "Quién la ve" de
   [pantallas.md](pantallas.md).
