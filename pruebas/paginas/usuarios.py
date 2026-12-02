"""Pantalla de usuarios (/usuarios), solo para el administrador."""

import apoyo


class Usuarios:
    def __init__(self, page):
        self.page = page
        self.nuevo = page.get_by_role("button", name="Nuevo usuario")
        self.buscador = page.get_by_placeholder("Buscar por nombre, apellido o email…")
        self.filtro_rol = page.get_by_role("combobox", name="Filtrar por rol")
        self.filtro_estado = page.get_by_role("combobox", name="Filtrar por estado")

    def abrir(self):
        self.page.goto("/usuarios")

    def dialogo(self, titulo):
        return self.page.get_by_role("dialog", name=titulo)

    def fila(self, texto):
        return self.page.get_by_role("row").filter(has_text=texto)

    def boton_de(self, texto, accion):
        return self.fila(texto).get_by_role("button", name=accion)

    def completar(self, dialogo, datos, teclear=True):
        poner = apoyo.escribir if teclear else apoyo.rellenar
        poner(dialogo.get_by_label("Nombre", exact=True), datos["nombre"])
        poner(dialogo.get_by_label("Apellido", exact=True), datos["apellido"])
        poner(dialogo.get_by_label("Email", exact=True), datos["email"])
        poner(dialogo.get_by_label("Teléfono", exact=True), datos["telefono"])
        dialogo.get_by_label("Rol", exact=True).select_option(label=datos["rol"])
        if "contrasena" in datos:
            poner(dialogo.get_by_label("Contraseña", exact=True), datos["contrasena"])
