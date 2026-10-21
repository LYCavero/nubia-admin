"""Panel de control (/dashboard)."""


class Dashboard:
    INDICADORES = (
        "Usuarios registrados",
        "Clientes registrados",
        "Administradores",
        "Total de productos",
        "Productos activos",
        "Productos con bajo stock",
        "Lotes por vencer (30 días)",
    )

    def __init__(self, page):
        self.page = page

    def abrir(self):
        self.page.goto("/dashboard")

    def indicador(self, etiqueta):
        """Tarjeta de un indicador: su etiqueta y, debajo, el número."""
        return self.page.get_by_text(etiqueta, exact=True).locator("xpath=..")

    def valor(self, etiqueta):
        return self.indicador(etiqueta).get_by_role("heading")
