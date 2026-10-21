"""La cáscara común de las pantallas: barra lateral, cabecera, aviso y confirmación."""

import re


class Shell:
    def __init__(self, page):
        self.page = page
        self.barra_lateral = page.get_by_role("complementary")
        self.menu = page.get_by_role("navigation")
        self.abrir_menu = page.get_by_role("button", name="Abrir menú")
        self.cerrar_sesion = page.get_by_role("button", name=re.compile(r"^Cerrar sesión"))
        self.cabecera = page.get_by_role("banner")
        self.aviso = page.get_by_role("status")
        self.confirmacion = Confirmacion(page)

    def enlace(self, nombre):
        """Enlace de la barra lateral ("Productos", "Kardex", …)."""
        return self.menu.get_by_role("link", name=nombre, exact=True)

    def nombre_usuario(self, nombre):
        return self.cabecera.get_by_text(nombre, exact=True)

    def bienvenida(self, nombre):
        return self.page.get_by_role("heading", name=re.compile(rf"Bienvenido nuevamente, {re.escape(nombre)}"))

    def titulo(self, texto):
        return self.page.get_by_role("heading", name=texto, level=1)

    def ir_a(self, nombre, pantalla):
        """Entra a una pantalla desde la barra lateral (en celular, abriendo el menú)."""
        if pantalla == "celular":
            self.abrir_menu.click()
        self.enlace(nombre).click()


class Confirmacion:
    """Modal "¿Estás seguro?" que reemplaza al confirm() del navegador."""

    def __init__(self, page):
        self.page = page

    def dialogo(self, titulo):
        return self.page.get_by_role("dialog", name=titulo)

    def aceptar(self, titulo, boton):
        self.dialogo(titulo).get_by_role("button", name=boton, exact=True).click()
