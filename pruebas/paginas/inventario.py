"""Pantalla de inventario (/inventario): buscar un producto y moverle el stock."""

import re


class Inventario:
    def __init__(self, page):
        self.page = page
        self.buscador = page.get_by_placeholder("Buscar producto por nombre o SKU…")
        self.resultados = page.get_by_role("listbox", name="Productos encontrados")
        self.registrar_ingreso = page.get_by_role("button", name="Registrar ingreso")
        self.registrar_salida = page.get_by_role("button", name="Registrar salida")
        self.registrar_ajuste = page.get_by_role("button", name="Registrar ajuste")
        self.stock = page.get_by_text("Stock actual / mínimo", exact=True).locator("xpath=following-sibling::p")
        self.ver_kardex = page.get_by_role("link", name="Ver kardex de este producto")

    def abrir(self):
        self.page.goto("/inventario")

    def elegir_producto(self, buscar, nombre):
        from apoyo import escribir

        escribir(self.buscador, buscar)
        self.resultados.get_by_role("option").filter(has_text=nombre).click()
        return self.page.get_by_role("heading", name=nombre, level=2)

    def dialogo(self, titulo):
        return self.page.get_by_role("dialog", name=titulo)

    def lote(self, codigo):
        return self.page.get_by_role("row").filter(has=self.page.get_by_role("cell", name=codigo, exact=True))

    @staticmethod
    def texto_stock(actual, minimo):
        return re.compile(rf"^\s*{actual}\s*/\s*{minimo}\s*$")
