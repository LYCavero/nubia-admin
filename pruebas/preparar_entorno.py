"""Entorno de los recorridos: base de prueba sembrada, backend y panel.

Los recorridos nunca usan la base de desarrollo (``aruma_db``) ni el backend
de :5050. Este módulo:

1. Comprueba que el backend apunta a una base que termina en ``_test``.
2. Aplica las migraciones (``flask --app run db upgrade``).
3. Vacía las filas de esa base y la vuelve a sembrar (``flask --app run
   seed``). Así cada corrida empieza con los mismos datos y sin productos ni
   usuarios de corridas anteriores.
4. Levanta el backend en ``:5074``, con CORS abierto para el panel, y el
   panel en ``:5075`` apuntando a él. (Chrome bloquea 5060 y 5061: son
   puertos de SIP.)

Los recorridos (``pytest pruebas``) lo llaman solos. Para mirar el panel a
mano con los mismos datos:

    .venv\\Scripts\\python.exe pruebas\\preparar_entorno.py

deja los dos servidores corriendo hasta que presiones Ctrl+C.

Variables opcionales: ``NUBIA_BACKEND`` (ruta del repo del backend),
``NUBIA_DB_PRUEBA`` (por defecto ``aruma_db_test``), ``NUBIA_PUERTO_API``
(5074) y ``NUBIA_PUERTO_ADMIN`` (5075).
"""

import os
import secrets
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

RAIZ_ADMIN = Path(__file__).resolve().parent.parent
RAIZ_BACKEND = Path(
    os.environ.get("NUBIA_BACKEND", RAIZ_ADMIN.parent / "Integrador-software-Sistema-ecommerce")
).resolve()
BASE_PRUEBA = os.environ.get("NUBIA_DB_PRUEBA", "aruma_db_test")
PUERTO_API = int(os.environ.get("NUBIA_PUERTO_API", "5074"))
PUERTO_ADMIN = int(os.environ.get("NUBIA_PUERTO_ADMIN", "5075"))
URL_API = f"http://127.0.0.1:{PUERTO_API}/api/v1"
URL_ADMIN = f"http://127.0.0.1:{PUERTO_ADMIN}"

# Contraseñas de los usuarios que crea `flask seed` (una por rol). Se fijan
# acá para que no dependan del .env del backend.
CONTRASENAS_SEED = {
    "SEED_ADMIN_PASSWORD": "admin123",
    "SEED_PERSONAL_PASSWORD": "personal123",
    "SEED_GERENCIA_PASSWORD": "gerencia123",
    "SEED_ESPECIALISTA_PASSWORD": "especialista123",
    "SEED_CLIENTE_PASSWORD": "cliente123",
}


def _python_de(repo):
    """Intérprete del ``.venv`` de un repositorio (Windows o Linux/macOS)."""
    for relativa in (".venv/Scripts/python.exe", ".venv/bin/python"):
        candidato = repo / relativa
        if candidato.exists():
            return str(candidato)
    raise RuntimeError(f"No encontré el entorno virtual .venv en {repo}")


def _entorno_backend():
    # load_dotenv no pisa variables que ya existen: estas mandan sobre el .env.
    entorno = dict(os.environ)
    entorno.update(
        DB_NAME=BASE_PRUEBA,
        PORT=str(PUERTO_API),
        FLASK_DEBUG="0",
        # El navegador llama a la API desde el origen del panel.
        CORS_ORIGINS=f"{URL_ADMIN},http://localhost:{PUERTO_ADMIN}",
        SMTP_HOST="",
        SMTP_USUARIO="",
        SMTP_PASSWORD="",
        SMTP_REMITENTE="",
        PYTHONIOENCODING="utf-8",
        **CONTRASENAS_SEED,
    )
    return entorno


def _entorno_admin():
    entorno = dict(os.environ)
    entorno.update(
        API_BASE_URL=URL_API,
        SECRET_KEY=secrets.token_hex(32),
        FLASK_DEBUG="0",
        PYTHONIOENCODING="utf-8",
    )
    return entorno


# Se ejecuta con el Python del backend, dentro de su repositorio.
_SCRIPT_VERIFICAR = """
import sys
from app import create_app, db
app = create_app()
with app.app_context():
    nombre = db.engine.url.database or ""
if not nombre.endswith("_test"):
    sys.exit(f"El backend apunta a {nombre!r}; los recorridos solo usan bases que terminan en _test.")
print(nombre)
"""

_SCRIPT_VACIAR = """
import sys
from sqlalchemy import text
from app import create_app, db
app = create_app()
with app.app_context():
    nombre = db.engine.url.database or ""
    if not nombre.endswith("_test"):
        sys.exit(f"Me niego a vaciar {nombre!r}: no termina en _test.")
    with db.engine.begin() as conexion:
        conexion.execute(text("SET FOREIGN_KEY_CHECKS = 0"))
        for tabla in reversed(db.metadata.sorted_tables):
            conexion.execute(text(f"DELETE FROM `{tabla.name}`"))
        conexion.execute(text("SET FOREIGN_KEY_CHECKS = 1"))
print(f"Filas borradas en {nombre}")
"""


def _correr_backend(*argumentos):
    resultado = subprocess.run(
        [_python_de(RAIZ_BACKEND), *argumentos],
        cwd=RAIZ_BACKEND,
        env=_entorno_backend(),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if resultado.returncode != 0:
        raise RuntimeError(
            f"Falló {' '.join(argumentos)} en el backend:\n{resultado.stdout}\n{resultado.stderr}"
        )
    return resultado.stdout.strip()


def preparar_base():
    """Migra, vacía y siembra la base de prueba. Devuelve el resumen del seed."""
    if not BASE_PRUEBA.endswith("_test"):
        raise RuntimeError(f"NUBIA_DB_PRUEBA debe terminar en _test (recibido: {BASE_PRUEBA!r})")
    _correr_backend("-c", _SCRIPT_VERIFICAR)
    _correr_backend("-m", "flask", "--app", "run", "db", "upgrade")
    _correr_backend("-c", _SCRIPT_VACIAR)
    return _correr_backend("-m", "flask", "--app", "run", "seed")


def _puerto_ocupado(puerto):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as conexion:
        conexion.settimeout(0.5)
        return conexion.connect_ex(("127.0.0.1", puerto)) == 0


def _esperar(url, proceso, nombre, segundos=40):
    limite = time.monotonic() + segundos
    while time.monotonic() < limite:
        if proceso.poll() is not None:
            raise RuntimeError(f"El {nombre} se cerró al arrancar (código {proceso.returncode}).")
        try:
            with urllib.request.urlopen(url, timeout=3) as respuesta:
                if respuesta.status < 500:
                    return
        except (urllib.error.URLError, ConnectionError, TimeoutError):
            pass
        time.sleep(0.4)
    raise RuntimeError(f"El {nombre} no respondió en {url} después de {segundos} s.")


class Servidores:
    """Backend y panel levantados para los recorridos."""

    def __init__(self, carpeta_logs):
        self.carpeta_logs = Path(carpeta_logs)
        self.procesos = []
        self._archivos = []

    def _lanzar(self, nombre, comando, cwd, entorno):
        self.carpeta_logs.mkdir(parents=True, exist_ok=True)
        log = open(self.carpeta_logs / f"{nombre}.log", "w", encoding="utf-8")
        self._archivos.append(log)
        proceso = subprocess.Popen(comando, cwd=cwd, env=entorno, stdout=log, stderr=subprocess.STDOUT)
        self.procesos.append(proceso)
        return proceso

    def iniciar(self):
        for puerto in (PUERTO_API, PUERTO_ADMIN):
            if _puerto_ocupado(puerto):
                raise RuntimeError(
                    f"El puerto {puerto} ya está en uso. Cierra lo que lo ocupa o elige otro con "
                    "NUBIA_PUERTO_API / NUBIA_PUERTO_ADMIN."
                )
        try:
            backend = self._lanzar(
                "backend",
                [_python_de(RAIZ_BACKEND), "-m", "flask", "--app", "run", "run", "--port", str(PUERTO_API)],
                RAIZ_BACKEND,
                _entorno_backend(),
            )
            _esperar(f"{URL_API}/public/categorias", backend, "backend")
            panel = self._lanzar(
                "panel",
                [_python_de(RAIZ_ADMIN), "-m", "flask", "--app", "app", "run", "--port", str(PUERTO_ADMIN)],
                RAIZ_ADMIN,
                _entorno_admin(),
            )
            _esperar(f"{URL_ADMIN}/login", panel, "servidor del panel")
        except Exception:
            self.detener()
            raise
        return self

    def detener(self):
        for proceso in reversed(self.procesos):
            if proceso.poll() is None:
                proceso.terminate()
                try:
                    proceso.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    proceso.kill()
        self.procesos.clear()
        for archivo in self._archivos:
            archivo.close()
        self._archivos.clear()


def main():
    print(f"Backend: {RAIZ_BACKEND}")
    print(f"Base de prueba: {BASE_PRUEBA}")
    print(preparar_base())
    servidores = Servidores(RAIZ_ADMIN / "pruebas" / "resultados" / "servidores").iniciar()
    print(f"API:   {URL_API}")
    print(f"Panel: {URL_ADMIN}   (Ctrl+C para detener)")
    try:
        while all(p.poll() is None for p in servidores.procesos):
            time.sleep(1)
        print("Uno de los servidores se detuvo; revisa pruebas/resultados/servidores/*.log")
    except KeyboardInterrupt:
        pass
    finally:
        servidores.detener()


if __name__ == "__main__":
    sys.exit(main())
