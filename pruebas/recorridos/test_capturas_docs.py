"""Capturas de la documentación (`docs/assets/`).

No es un recorrido: recorre cada pantalla y guarda la imagen que referencia `docs/pantallas.md`.
Solo corre si se pide (`NUBIA_CAPTURAS=1`), para no pisar las imágenes en cada verificación.
Ver la sección "Capturas" de `docs/README.md`.
"""

import os
from pathlib import Path

import pytest
from playwright.sync_api import expect

import api_prueba as api
from conftest import iniciar_sesion
from paginas.alertas import Alertas
from paginas.dashboard import Dashboard
from paginas.inventario import Inventario
from paginas.kardex import Kardex
from paginas.login import Login
from paginas.marcas_categorias import MarcasCategorias
from paginas.productos import Productos
from paginas.usuarios import Usuarios

ASSETS = Path(__file__).resolve().parents[2] / "docs" / "assets"

pytestmark = [
    pytest.mark.solo_escritorio,
    pytest.mark.skipif(
        os.environ.get("NUBIA_CAPTURAS") != "1",
        reason="Solo con NUBIA_CAPTURAS=1: regenera docs/assets/",
    ),
]


def _guardar(page, nombre):
    page.wait_for_timeout(500)
    destino = ASSETS / "pantallas" / f"{nombre}.png"
    destino.parent.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(destino))


def test_capturas_docs_admin(pagina, pantalla, sello):
    """Capturas de la documentación del panel"""
    nombre = f"Sérum Vitamina C {sello}"
    api.crear_producto(nombre, f"SER-{sello}", minimo=5, costo=20.0)

    Login(pagina).abrir()
    _guardar(pagina, "01-login")

    iniciar_sesion(pagina)
    Dashboard(pagina).abrir()
    _guardar(pagina, "02-panel-de-control")

    productos = Productos(pagina)
    productos.abrir()
    _guardar(pagina, "03-productos")
    productos.nuevo.click()
    expect(pagina.get_by_role("dialog", name="Nuevo producto")).to_be_visible()
    _guardar(pagina, "04-productos-nuevo")

    MarcasCategorias(pagina).abrir()
    _guardar(pagina, "05-marcas-y-categorias")

    inventario = Inventario(pagina)
    inventario.abrir()
    expect(inventario.elegir_producto(nombre, nombre)).to_be_visible()
    _guardar(pagina, "06-inventario")
    inventario.registrar_ingreso.click()
    expect(inventario.dialogo("Registrar ingreso de lote")).to_be_visible()
    _guardar(pagina, "07-inventario-ingreso-de-lote")

    Kardex(pagina).abrir()
    _guardar(pagina, "08-kardex")

    Alertas(pagina).abrir()
    _guardar(pagina, "09-alertas")

    Usuarios(pagina).abrir()
    _guardar(pagina, "10-usuarios")
