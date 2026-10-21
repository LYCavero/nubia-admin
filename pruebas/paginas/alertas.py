"""Pantalla de alertas (/alertas): stock bajo el mínimo y lotes por vencer."""


class Alertas:
    def __init__(self, page):
        self.page = page
        self.dias = page.get_by_label("Ventana de vencimiento (días)")

    def abrir(self):
        self.page.goto("/alertas")

    def tabla(self, titulo):
        """La tarjeta "Stock bajo el mínimo" o "Lotes por vencer"."""
        return self.page.get_by_role("heading", name=titulo, level=2).locator("xpath=ancestor::div[contains(concat(' ', @class, ' '), ' admin-card ')][1]")

    def fila(self, titulo, texto):
        return self.tabla(titulo).get_by_role("row").filter(has_text=texto)
