# Nubia — Frontend Administrativo

Panel de administracion del sistema Nubia. Consume la API del backend; no
accede a la base de datos directamente.

## Arquitectura del proyecto

Nubia se compone de tres repositorios independientes, sin repo raiz que los
una:

| Repositorio | Rol | Remoto |
|---|---|---|
| `Integrador-software-Sistema-ecommerce` | API y acceso a MySQL. Unica pieza que habla con la base de datos. | `https://github.com/abelmendozaanthony/Integrador-software-Sistema-ecommerce.git` |
| `nubia-admin` | Este repo. Panel interno: productos, marcas y categorías, usuarios, inventario y alertas. | `https://github.com/LYCavero/nubia-admin.git` (privado) |
| `nubia-web` | Frontend publico: catalogo y compra para clientes finales. | `https://github.com/LYCavero/nubia-web.git` (privado) |

Orden de arranque (nada funciona sin la capa anterior):

```
MySQL (aruma_db)  →  backend :5050  →  nubia-web :5001
                                    →  nubia-admin :5002
```

## Estado

Stack: Flask + Jinja2, patrón B (cáscara + fetch). Flask solo renderiza el
layout (`app.py`, `templates/base.html` con sidebar y cabecera); todos los
datos se piden desde el navegador contra la API del backend con `fetch`,
con el JWT en `localStorage`. Cómo funciona cada pantalla, los permisos
por rol y los pendientes están en [`docs/`](docs/README.md).

Pantallas ya construidas y funcionales:

| Pantalla | Ruta | Qué hace |
|---|---|---|
| Login | `/login` | Autentica contra `POST /api/v1/auth/admin/login` |
| Panel de control | `/dashboard` | Resumen de negocio (`GET /admin/resumen`), lotes por vencer y stock bajo |
| Productos | `/productos` | CRUD de productos |
| Marcas y categorías | `/marcas-categorias` | CRUD de marcas y de categorías |
| Usuarios | `/usuarios` | CRUD de usuarios internos |
| Inventario | `/inventario` | Ingreso de lotes (con costo unitario), salidas y ajustes |
| Kardex | `/kardex` | Historial valorizado de movimientos, con filtros y exportación a Excel |
| Alertas | `/alertas` | Stock bajo el mínimo y lotes próximos a vencer |

Visibilidad por rol (declarada en `static/js/shell.js`, espejo de los
grupos de permiso del backend):

| Rol | Qué ve |
|---|---|
| Administrador | Todas las pantallas |
| Personal | Panel de control, productos, marcas y categorías, inventario, kardex, alertas (sin usuarios) |
| Gerencia | Solo panel de control |
| Especialista | Solo panel de control |

`legacy/` sigue siendo la especificación visual original de Abel para
estas pantallas, además de la referencia de la que se derivaron los
componentes de `static/css/admin.css` (ver `docs/componentes.md`); ese
código no se ejecuta en este repositorio. Ver `legacy/README.md`.

## Requisitos previos

- Python 3.11
- Backend del proyecto corriendo y accesible en `:5050`. Ya tiene CORS
  habilitado para el origen de este frontend: el default de
  `CORS_ORIGINS` incluye `http://localhost:5002`

## Cómo levantarlo

Guía paso a paso completa (MySQL, backend, los tres `.env`) en
`../docs/Guia de instalacion - Nubia.html` (la misma guía viene dentro del ZIP `../docs/Nubia - Proyecto para instalar.zip`). Resumen para quien ya tiene el
backend corriendo:

```powershell
# 1. Crear y activar el entorno virtual
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Instalar dependencias
pip install -r requirements.txt

# 3. Configurar variables de entorno
Copy-Item .env.example .env
# completar SECRET_KEY y API_BASE_URL en .env

# 4. Levantar el servidor en el puerto de convencion (5002)
flask run --port=5002
```

Orden de arranque: MySQL (`aruma_db`) → backend `:5050` → `nubia-admin`
`:5002`. El panel pide todos sus datos desde el navegador contra la API
del backend (patrón B), así que necesita el backend corriendo antes de
poder iniciar sesión.

## Pruebas de recorridos

Recorridos del panel con Playwright para Python: inician sesión, buscan y filtran, abren los
modales, crean y editan, mueven el inventario y exportan el kardex, como lo haría el personal, y
guardan una captura de cada paso. Qué hace cada recorrido, en lenguaje de usuario, está en
[`docs/recorridos.md`](docs/recorridos.md); el código, en `pruebas/`.

No usan la base de desarrollo ni el backend de `:5050`: cada corrida aplica las migraciones,
vacía y vuelve a sembrar `aruma_db_test` (`flask seed`), levanta su propio backend en `:5074`
(con CORS abierto para el panel) y el panel en `:5075` apuntando a él. Requiere el repositorio
del backend al lado de este, con su `.venv` y su `.env` (usuario de MySQL con permisos sobre
`aruma_db_test`).

Instalación, una sola vez:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m playwright install chromium
```

Modo rápido (sin ventana, sin pausas; todos los recorridos en escritorio y celular):

```powershell
.\.venv\Scripts\python.exe -m pytest pruebas
```

Modo demostración (navegador visible, despacio, tecleo letra por letra y video):

```powershell
$env:NUBIA_MODO="demo"; .\.venv\Scripts\python.exe -m pytest pruebas -k "a1_ or a4_" ; Remove-Item Env:NUBIA_MODO
```

Opciones: `-k a8_` corre un solo recorrido (con el guion bajo, `a1_` no incluye a `a10`);
`$env:NUBIA_PANTALLA="escritorio"` (o `"celular"`) limita la pantalla; `$env:NUBIA_VIDEO="1"`
graba video también en modo rápido.

Cada corrida deja su carpeta en `pruebas/resultados/<AAAAMMDD-HHMM>/` (ignorada por git):
`reporte.html` con cada recorrido, sus pasos y capturas, el video y si pasó o falló; además
`capturas/`, `videos/`, `descargas/` y los logs de los servidores en `servidores/`.

En cada paso, además de lo que pide el recorrido, se revisa que no haya errores en la consola ni
respuestas 4xx/5xx inesperadas, que a 390 px no haya scroll horizontal y que ningún texto quede
cortado (por ejemplo, una etiqueta partida en dos líneas en un modal de dos columnas).

Para mirar el panel a mano con los mismos datos de prueba:
`.\.venv\Scripts\python.exe pruebas\preparar_entorno.py` deja el backend y el panel corriendo
hasta Ctrl+C. Con esos servidores arriba, `$env:NUBIA_USAR_SERVIDORES="1"` hace que los
recorridos los usen en vez de levantar los suyos (sin volver a sembrar la base).

## Variables de entorno

| Variable | Uso |
|---|---|
| `SECRET_KEY` | Firma las cookies de sesion de Flask |
| `API_BASE_URL` | URL base del backend, p. ej. `http://localhost:5050/api/v1` |

## Convenciones

- Ramas de trabajo a partir de `main`; los cambios entran por pull request.
- Los secretos y credenciales nunca se versionan: usar `.env` a partir de
  `.env.example`.
- Diseño: toda pantalla sigue la guía compartida con la tienda,
  [`docs/diseno.md`](docs/diseno.md) (fuentes, colores, logo y componentes),
  y usa los componentes `admin-*` de [`docs/componentes.md`](docs/componentes.md).
  Las reglas para trabajar en el código están en `CLAUDE.md`.
