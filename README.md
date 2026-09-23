# Nubia — Frontend Administrativo

Panel de administracion del sistema Nubia. Consume la API del backend; no
accede a la base de datos directamente.

## Arquitectura del proyecto

Nubia se compone de tres repositorios independientes, sin repo raiz que los
una:

| Repositorio | Rol | Remoto |
|---|---|---|
| `Integrador-software-Sistema-ecommerce` | API y acceso a MySQL. Unica pieza que habla con la base de datos. | `git@github-personal:abelmendozaanthony/Integrador-software-Sistema-ecommerce.git` |
| `nubia-admin` | Este repo. Panel interno: gestion de citas, clientes, inventario. | `git@github-personal:LYCavero/nubia-admin.git` (privado) |
| `nubia-web` | Frontend publico: catalogo y compra para clientes finales. | `git@github-personal:LYCavero/nubia-web.git` (privado) |

Orden de arranque (nada funciona sin la capa anterior):

```
MySQL (aruma_db)  →  backend :5050  →  nubia-web :5001
                                    →  nubia-admin :5002
```

## Estado

Stack decidido (2026-09-16): Flask + Jinja2, patron B (cascara + fetch).
Ver `CLAUDE.md` de este repo para el detalle completo. La cascara de la
aplicacion ya existe (`app.py`, `templates/base.html` con sidebar y
cabecera, login con JWT): ver "Cómo levantarlo" abajo. Las pantallas de
`/productos`, `/marcas-categorias` y `/usuarios` estan en construccion;
`legacy/` sigue siendo la especificacion visual de las pantallas que aun
no se reconstruyeron. Ver `legacy/README.md`.

## Requisitos previos

- Python 3.11
- Backend del proyecto corriendo y accesible en `:5050`. Ya tiene CORS
  habilitado para el origen de este frontend: el default de
  `CORS_ORIGINS` incluye `http://localhost:5002`

## Cómo levantarlo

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

## Variables de entorno

| Variable | Uso |
|---|---|
| `SECRET_KEY` | Firma las cookies de sesion de Flask |
| `API_BASE_URL` | URL base del backend, p. ej. `http://localhost:5050/api/v1` |

## Convenciones

- Ramas de trabajo a partir de `main`; los cambios entran por pull request.
- Los secretos y credenciales nunca se versionan: usar `.env` a partir de
  `.env.example`.
