# Nubia — Documentación del panel administrativo

`nubia-admin` es el panel interno de Nubia: lo usa el personal para gestionar productos, marcas,
categorías, inventario, kardex, alertas y usuarios. No tiene base de datos propia: todo lo pide a
la API del backend (`Integrador-software-Sistema-ecommerce`, ver su carpeta `docs/`).

## Cómo obtiene los datos

Flask solo arma la "cáscara" de cada pantalla: la plantilla base con la barra lateral y la
cabecera. Los datos los pide el navegador, con `fetch`, directamente a la API.

| Qué | Dónde está |
|---|---|
| Rutas de las pantallas | `app.py` (un solo archivo) |
| URL de la API | Variable `API_BASE_URL` del `.env`. Cada plantilla la publica en `<meta name="api-base-url">` y `static/js/api.js` la lee de ahí |
| Cliente HTTP | `apiFetch` en `static/js/api.js`: agrega el token y maneja la sesión vencida |
| Login | `static/js/auth.js`, el único que usa `fetch` directo (todavía no hay token) |
| Sesión, cabecera y permisos por rol | `static/js/shell.js` |
| Funciones comunes de las pantallas | `static/js/admin-common.js` |

Como el navegador llama a la API desde otro origen, el backend tiene CORS habilitado para
`http://localhost:5002` (variable `CORS_ORIGINS` del backend).

## Sesión

1. En `/login` el usuario escribe correo y contraseña. `auth.js` llama a
   `POST /api/v1/auth/admin/login`, que solo acepta roles internos (un cliente de la tienda no
   puede entrar).
2. El token JWT se guarda en `localStorage` (clave `nubia_admin_token`) y viaja en cada llamada
   como `Authorization: Bearer <token>`.
3. Si ya hay un token guardado, `/login` manda directo a `/dashboard`. Si no hay token, cualquier
   otra pantalla manda a `/login` antes de mostrar nada.
4. Si la API responde 401 (token vencido o inválido), `apiFetch` borra el token, recuerda la
   pantalla en la que estabas y manda al login, que muestra "Tu sesión expiró. Vuelve a iniciar
   sesión para continuar." Al volver a entrar, regresa a esa pantalla.
5. "Cerrar sesión" (abajo en la barra lateral) borra el token y vuelve al login.

## Actores

| Rol | Qué hace en el panel |
|---|---|
| Administrador | Todo, incluida la gestión de usuarios |
| Personal | Catálogo, inventario, kardex y alertas |
| Gerencia | Solo el panel de control |
| Especialista | Solo el panel de control |

El detalle está en [roles-y-permisos.md](roles-y-permisos.md).

## Capturas

Cada pantalla tiene su captura en `docs/assets/pantallas/NN-descripcion.png`, numerada en el orden
en que la recorre un usuario y referenciada desde [pantallas.md](pantallas.md) ("Cómo se ve"). Sirven para saber
cómo se ve hoy sin levantar los servidores y como referencia de diseño junto a [diseno.md](diseno.md).

- Las genera `pruebas/recorridos/test_capturas_docs.py` con los mismos servidores y datos de los
  recorridos: `$env:NUBIA_CAPTURAS="1"` y `pytest pruebas -k capturas` (comando completo en el
  paso 4 de `.claude/commands/nubia-doc-commit.md`).
- Toda captura nueva se referencia desde un documento en el mismo commit; una imagen sin
  referencia no se sube.
- Si un cambio modifica lo que se ve, la captura se regenera en el mismo PR.

## Índice

| Documento | Contenido |
|---|---|
| [pantallas.md](pantallas.md) | Cada pantalla, su ruta, quién la ve y los endpoints que usa |
| [roles-y-permisos.md](roles-y-permisos.md) | Qué ve cada rol y cómo se aplica en el panel |
| [componentes.md](componentes.md) | Catálogo de componentes `admin-*` con su HTML listo para copiar |
| [diseno.md](diseno.md) | Fuentes, colores, logo y componentes (igual para la tienda y el admin) |
| [recorridos.md](recorridos.md) | Recorridos del panel (A1–A14) que repiten las pruebas de `pruebas/` |
| [pendientes.md](pendientes.md) | Lo que falta implementar o corregir |
| [commits-documentados.md](commits-documentados.md) | Ramas cuya documentación ya se revisó con `/nubia-doc-commit` |

Instalación y variables de entorno: [README del repositorio](../README.md). Convenciones de código:
[CLAUDE.md](../CLAUDE.md). Planes de trabajo: `odd/tasks/`.
