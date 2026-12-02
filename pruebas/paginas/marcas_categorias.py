"""Pantalla de marcas y categorías (/marcas-categorias), con sus dos pestañas."""


class MarcasCategorias:
    def __init__(self, page):
        self.page = page
        self.pestana_marcas = page.get_by_role("tab", name="Marcas")
        self.pestana_categorias = page.get_by_role("tab", name="Categorías")
        self.nueva_marca = page.get_by_role("button", name="Nueva marca")
        self.nueva_categoria = page.get_by_role("button", name="Nueva categoría")
        self.listado_marcas = page.get_by_role("tabpanel", name="Marcas")
        self.listado_categorias = page.get_by_role("tabpanel", name="Categorías")

    def abrir(self):
        self.page.goto("/marcas-categorias")

    def dialogo(self, titulo):
        return self.page.get_by_role("dialog", name=titulo)

    def fila(self, panel, texto):
        return panel.get_by_role("row").filter(has_text=texto)
