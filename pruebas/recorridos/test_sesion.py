"""A1, A2, A12, A13 y A14 de docs/recorridos.md."""

import re

import pytest
from playwright.sync_api import expect

from apoyo import paso, permitir_error
from conftest import USUARIOS, iniciar_sesion
from paginas.dashboard import Dashboard
from paginas.login import Login
from paginas.shell import Shell

MODULOS = ["Panel de control", "Productos", "Marcas y categorías", "Inventario", "Kardex", "Alertas", "Usuarios"]


def test_a1_login_incorrecto_y_correcto(pagina, pantalla):
    """Iniciar sesión"""
    login = Login(pagina)
    login.abrir()
    expect(login.logo.first).to_be_visible()
    expect(login.correo).to_be_visible()
    expect(login.contrasena).to_be_visible()
    paso(pagina, "Entro al login y veo el logo y el formulario")

    permitir_error(401, "/auth/admin/login")
    login.ingresar_con("admin@aruma.com", "ClaveEquivocada1")
    expect(login.error).to_have_text("Credenciales inválidas o no autorizado")
    expect(pagina).to_have_url(re.compile(r"/login$"))
    expect(login.correo).to_have_value("admin@aruma.com")
    paso(pagina, "Con una contraseña equivocada veo el aviso y sigo en el login")

    correo, contrasena, nombre = USUARIOS["Administrador"]
    login.ingresar_con(correo, contrasena)
    expect(pagina).to_have_url(re.compile(r"/dashboard$"))
    shell = Shell(pagina)
    expect(shell.bienvenida(nombre)).to_be_visible()
    if pantalla == "escritorio":
        expect(shell.nombre_usuario(nombre)).to_be_visible()
        expect(shell.cabecera.get_by_text("Administrador", exact=True)).to_be_visible()
    paso(pagina, "Con la contraseña correcta llego al panel con mi nombre")


def test_a2_panel_de_control(pagina, pantalla):
    """Ver el panel de control"""
    iniciar_sesion(pagina)
    panel = Dashboard(pagina)
    for etiqueta in Dashboard.INDICADORES:
        expect(panel.valor(etiqueta)).to_have_text(re.compile(r"^\d+$"))
    expect(panel.valor("Total de productos")).not_to_have_text("0")
    paso(pagina, "Veo las siete tarjetas del panel, cada una con su número")

    panel.indicador("Productos con bajo stock").click()
    expect(pagina).to_have_url(re.compile(r"/alertas$"))
    expect(Shell(pagina).titulo("Alertas de inventario")).to_be_visible()
    paso(pagina, 'La tarjeta "Productos con bajo stock" me lleva a las alertas')


def _menu_visible(pagina, pantalla):
    if pantalla == "celular":
        Shell(pagina).abrir_menu.click()


def _revisar_menu(pagina, permitidos):
    shell = Shell(pagina)
    for modulo in MODULOS:
        if modulo in permitidos:
            expect(shell.enlace(modulo)).to_be_visible()
        else:
            expect(shell.enlace(modulo)).to_be_hidden()


def test_a12_vista_por_rol(pagina, pantalla):
    """Cada rol ve solo sus pantallas"""
    shell = Shell(pagina)
    iniciar_sesion(pagina, "Personal")
    _menu_visible(pagina, pantalla)
    _revisar_menu(pagina, MODULOS[:-1])
    paso(pagina, 'Como Personal veo todo el menú menos "Usuarios"')

    pagina.goto("/usuarios")
    expect(shell.titulo("Sin acceso")).to_be_visible()
    expect(pagina.get_by_text("Tu rol no tiene acceso a este módulo.")).to_be_visible()
    paso(pagina, "Si entro directo a /usuarios veo «Sin acceso»")

    _menu_visible(pagina, pantalla)
    shell.cerrar_sesion.click()
    expect(pagina).to_have_url(re.compile(r"/login$"))
    iniciar_sesion(pagina, "Gerencia")
    _menu_visible(pagina, pantalla)
    _revisar_menu(pagina, ["Panel de control"])
    paso(pagina, "Como Gerencia solo veo el panel de control")

    pagina.goto("/productos")
    expect(shell.titulo("Sin acceso")).to_be_visible()
    paso(pagina, "Si entro directo a /productos veo «Sin acceso»")


@pytest.mark.solo_celular
def test_a13_menu_en_celular(pagina, pantalla):
    """Usar el menú en el celular"""
    shell = Shell(pagina)
    iniciar_sesion(pagina)
    expect(shell.abrir_menu).to_be_visible()
    expect(shell.enlace("Productos")).not_to_be_in_viewport()
    paso(pagina, 'El menú está guardado y arriba veo "Abrir menú"')

    shell.abrir_menu.click()
    for modulo in MODULOS:
        expect(shell.enlace(modulo)).to_be_in_viewport()
    paso(pagina, "Abro el menú y veo todas las secciones")

    shell.enlace("Productos").click()
    expect(pagina).to_have_url(re.compile(r"/productos$"))
    expect(shell.titulo("Productos")).to_be_visible()
    expect(shell.enlace("Productos")).not_to_be_in_viewport()
    paso(pagina, "Elijo Productos, llego a la pantalla y el menú se guarda")


def test_a14_cerrar_sesion(pagina, pantalla):
    """Cerrar sesión"""
    shell = Shell(pagina)
    iniciar_sesion(pagina)
    _menu_visible(pagina, pantalla)
    expect(shell.cerrar_sesion).to_be_visible()
    paso(pagina, 'Veo "Cerrar sesión" al final del menú')

    shell.cerrar_sesion.click()
    expect(pagina).to_have_url(re.compile(r"/login$"))
    expect(Login(pagina).ingresar).to_be_visible()
    paso(pagina, "Cierro sesión y vuelvo al login")

    pagina.goto("/dashboard")
    expect(pagina).to_have_url(re.compile(r"/login$"))
    paso(pagina, "Si intento volver al panel, me devuelve al login")
