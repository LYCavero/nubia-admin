"""Pantalla de inicio de sesión (/login)."""

import apoyo


class Login:
    def __init__(self, page):
        self.page = page
        self.correo = page.get_by_label("Correo", exact=True)
        self.contrasena = page.get_by_label("Contraseña", exact=True)
        self.ingresar = page.get_by_role("button", name="Ingresar al panel")
        self.error = page.get_by_role("alert")
        self.logo = page.get_by_role("img", name="Nubia")

    def abrir(self):
        self.page.goto("/login")

    def ingresar_con(self, correo, contrasena, teclear=True):
        poner = apoyo.escribir if teclear else apoyo.rellenar
        poner(self.correo, correo)
        poner(self.contrasena, contrasena)
        self.ingresar.click()
