"""Pantalla del kardex (/kardex): movimientos valorizados y exportación a Excel."""


class Kardex:
    def __init__(self, page):
        self.page = page
        self.buscador = page.get_by_role("textbox", name="Buscar producto por nombre o SKU")
        self.resultados = page.get_by_role("listbox", name="Productos encontrados")
        self.filtro_tipo = page.get_by_role("combobox", name="Filtrar por tipo de movimiento")
        self.filtro_lote = page.get_by_role("combobox", name="Filtrar por lote")
        self.buscar = page.get_by_role("button", name="Buscar", exact=True)
        self.limpiar = page.get_by_role("button", name="Limpiar", exact=True)
        self.exportar = page.get_by_role("button", name="Exportar a Excel")
        self.tabla = page.get_by_role("table")

    def abrir(self):
        self.page.goto("/kardex")

    def elegir_producto(self, buscar, nombre):
        from apoyo import escribir

        escribir(self.buscador, buscar)
        self.resultados.get_by_role("option").filter(has_text=nombre).click()

    def filas(self):
        return self.tabla.locator("tbody").get_by_role("row")
