"""Pantalla de productos (/productos) y su modal de crear o editar."""

import apoyo


class Productos:
    def __init__(self, page):
        self.page = page
        self.nuevo = page.get_by_role("button", name="Nuevo producto")
        self.buscador = page.get_by_placeholder("Buscar por nombre o SKU…")
        self.filtro_categoria = page.get_by_role("combobox", name="Filtrar por categoría")
        self.filtro_marca = page.get_by_role("combobox", name="Filtrar por marca")
        self.filtro_estado = page.get_by_role("combobox", name="Filtrar por estado")
        self.modal = ModalProducto(page)

    def abrir(self):
        self.page.goto("/productos")

    def fila(self, texto):
        return self.page.get_by_role("row").filter(has_text=texto)

    def boton_de(self, texto, accion):
        """Botón de una fila: "Editar", "Desactivar" o "Reactivar"."""
        return self.fila(texto).get_by_role("button", name=accion)


class ModalProducto:
    def __init__(self, page):
        self.page = page
        # El mismo modal sirve para crear y para editar: cambia solo su título.
        self.caja = page.get_by_role("dialog").filter(has=page.get_by_label("SKU", exact=True))

    def titulo(self, texto):
        return self.caja.get_by_role("heading", name=texto)

    def campo(self, etiqueta):
        return self.caja.get_by_label(etiqueta, exact=True)

    def completar(self, datos, teclear=True):
        poner = apoyo.escribir if teclear else apoyo.rellenar
        poner(self.campo("Nombre"), datos["nombre"])
        poner(self.campo("SKU"), datos["sku"])
        poner(self.campo("Precio de venta"), datos["precio"])
        self.campo("Categoría").select_option(label=datos["categoria"])
        self.campo("Marca").select_option(label=datos["marca"])
        poner(self.campo("Precio de costo"), datos["costo"])
        poner(self.campo("Stock mínimo"), datos["minimo"])

    def guardar(self):
        self.caja.get_by_role("button", name="Guardar").click()
