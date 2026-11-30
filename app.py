"""Aplicación Flask del panel administrativo de Nubia.

Patrón B: Flask renderiza solo la cáscara (layout, sidebar, cabecera).
Todos los datos —incluido el login— se piden desde el navegador con
fetch vanilla contra la API del backend (``API_BASE_URL``), con el JWT
guardado en ``localStorage`` y enviado como header ``Authorization:
Bearer <token>``. Ver ``static/js/api.js``, ``static/js/auth.js`` y
``static/js/shell.js``.
"""

import os

from dotenv import load_dotenv
from flask import Flask, redirect, render_template, url_for

load_dotenv()

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "")
app.config["API_BASE_URL"] = os.environ.get("API_BASE_URL", "http://localhost:5050/api/v1")


@app.context_processor
def inyectar_configuracion():
    """Pone la URL base de la API a disposición de toda plantilla.

    Las plantillas la exponen en la etiqueta <meta name="api-base-url">;
    los JS de página (api.js) la leen de ahí. Ningún script debe traer
    esta URL escrita a mano.
    """
    return {"api_base_url": app.config["API_BASE_URL"]}


@app.route("/login")
def login():
    """Pantalla de login. La validación de credenciales la hace la API."""
    return render_template("login.html")


@app.route("/")
def inicio():
    """Sin sesión propia del lado del servidor: el guard vive en el navegador."""
    return redirect(url_for("dashboard"))


@app.route("/dashboard")
def dashboard():
    return render_template("dashboard.html")


@app.route("/productos")
def productos():
    return render_template("productos.html")


@app.route("/marcas-categorias")
def marcas_categorias():
    return render_template("marcas_categorias.html")


@app.route("/usuarios")
def usuarios():
    return render_template("usuarios.html")


@app.route("/inventario")
def inventario():
    """HU05/HU06/HU08 (Sprint 2): entradas por lote, salidas, ajustes y
    kardex de un producto. Restringida a Administrador/Personal en el
    backend (`Rol.GESTION_CATALOGO`); el guard de rol del lado del cliente
    vive en `static/js/shell.js` (`MODULOS_POR_ROL`)."""
    return render_template("inventario.html")


@app.route("/alertas")
def alertas():
    """HU07 (Sprint 2): stock bajo el mínimo y lotes por vencer. Misma
    restricción de rol que `/inventario`."""
    return render_template("alertas.html")


@app.route("/citas")
def citas():
    """HU13: agenda de citas (semana y lista), cambio de estado y
    asignacion de especialista. Roles: `Rol.GESTION_CITAS` del backend
    (Administrador, Personal, Especialista)."""
    return render_template("citas.html")


@app.route("/kardex")
def kardex():
    """HU22/RF16 (Sprint 2, ampliación): kardex valorizado con filtros y
    exportación a Excel, separado de `/inventario` como pantalla propia.
    Misma restricción de rol que `/inventario` (`Rol.GESTION_CATALOGO`)."""
    return render_template("kardex.html")


if __name__ == "__main__":
    app.run(port=5002, debug=True)
