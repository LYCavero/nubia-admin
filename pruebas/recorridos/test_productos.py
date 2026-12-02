"""A3, A4, A5 y A6 de docs/recorridos.md."""

import re

from playwright.sync_api import expect

import api_prueba as api
from apoyo import escribir, paso
from conftest import iniciar_sesion
from paginas.productos import Productos
from paginas.shell import Shell

SEMBRADO = "Crema Facial Hidratante"  # lo crea `flask seed`


def _entrar(pagina, pantalla):
    iniciar_sesion(pagina)
    Shell(pagina).ir_a("Productos", pantalla)
    productos = Productos(pagina)
    expect(Shell(pagina).titulo("Productos")).to_be_visible()
    return productos


def test_a3_buscar_y_filtrar(pagina, pantalla, sello):
    """Buscar y filtrar productos"""
    categoria, marca = f"Labiales {sello}", f"Maybelline {sello}"
    labial, serum = f"Labial Mate {sello}", f"Sérum {sello}"
    api.crear_categoria(categoria)
    api.crear_marca(marca)
    api.crear_producto(labial, f"LAB-{sello}", categoria=categoria, marca=marca)
    inactivo = api.crear_producto(serum, f"SER-{sello}")
    api.desactivar_producto(inactivo["id_producto"])

    productos = _entrar(pagina, pantalla)
    expect(productos.fila(SEMBRADO)).to_be_visible()
    paso(pagina, 'Entro a Productos y veo "Crema Facial Hidratante" en el listado')

    escribir(productos.buscador, labial)
    expect(productos.fila(labial)).to_be_visible()
    expect(productos.fila(SEMBRADO)).to_have_count(0)
    paso(pagina, "Busco el labial por su nombre y queda solo él")

    productos.buscador.fill("")
    productos.filtro_categoria.select_option(label=categoria)
    expect(productos.fila(labial)).to_be_visible()
    expect(productos.fila(SEMBRADO)).to_have_count(0)
    paso(pagina, "Filtro por la categoría nueva y aparece solo el labial")

    productos.filtro_categoria.select_option(label="Todas las categorías")
    productos.filtro_marca.select_option(label=marca)
    expect(productos.fila(labial)).to_be_visible()
    expect(productos.fila(SEMBRADO)).to_have_count(0)
    paso(pagina, "Filtro por la marca nueva y aparece solo el labial")

    productos.filtro_marca.select_option(label="Todas las marcas")
    productos.filtro_estado.select_option(label="Inactivo")
    expect(productos.fila(serum)).to_contain_text("Inactivo")
    expect(productos.fila(SEMBRADO)).to_have_count(0)
    paso(pagina, 'Filtro por estado "Inactivo" y aparece el sérum desactivado')


def test_a4_crear_producto(pagina, pantalla, sello):
    """Crear un producto"""
    productos = _entrar(pagina, pantalla)
    productos.nuevo.click()
    dialogo = pagina.get_by_role("dialog", name="Nuevo producto")
    expect(dialogo).to_be_visible()
    expect(productos.modal.campo("Nombre")).to_have_value("")
    paso(pagina, 'Presiono "Nuevo producto" y se abre el formulario vacío')

    productos.modal.guardar()
    expect(dialogo).to_be_visible()
    nombre = productos.modal.campo("Nombre")
    assert nombre.evaluate("el => el.validity.valueMissing"), "El campo Nombre debería marcarse como obligatorio"
    assert nombre.evaluate("el => el.validationMessage"), "El navegador debería explicar qué falta en Nombre"
    paso(pagina, "Guardo sin llenar nada y el formulario no se envía: Nombre es obligatorio")

    datos = {
        "nombre": f"Delineador Líquido {sello}",
        "sku": f"DEL-{sello}",
        "precio": "39.90",
        "categoria": "Cuidado Capilar",
        "marca": "L'Oreal",
        "costo": "18.50",
        "minimo": "4",
    }
    productos.modal.completar(datos)
    paso(pagina, "Lleno todos los campos del producto")
    productos.modal.guardar()
    expect(dialogo).to_be_hidden()
    expect(Shell(pagina).aviso).to_have_text("Producto creado.")
    paso(pagina, 'Guardo y veo "Producto creado."')

    escribir(productos.buscador, datos["sku"])
    fila = productos.fila(datos["sku"])
    expect(fila).to_contain_text(datos["nombre"])
    expect(fila).to_contain_text("S/ 39.90")
    expect(fila).to_contain_text("Activo")
    paso(pagina, "Busco su SKU y el producto está en el listado")


def test_a5_editar_producto(pagina, pantalla, sello):
    """Editar un producto"""
    original = f"Rubor Compacto {sello}"
    api.crear_producto(original, f"RUB-{sello}", precio=30.0)
    productos = _entrar(pagina, pantalla)

    escribir(productos.buscador, f"RUB-{sello}")
    productos.boton_de(original, "Editar").click()
    dialogo = pagina.get_by_role("dialog", name="Editar producto")
    expect(dialogo).to_be_visible()
    expect(productos.modal.campo("Nombre")).to_have_value(original)
    paso(pagina, 'Busco el producto por su SKU, presiono "Editar" y el formulario trae su nombre')

    nuevo = f"Rubor Compacto Rosa {sello}"
    escribir(productos.modal.campo("Nombre"), nuevo)
    escribir(productos.modal.campo("Precio de venta"), "45.90")
    productos.modal.guardar()
    expect(dialogo).to_be_hidden()
    expect(Shell(pagina).aviso).to_have_text("Producto actualizado.")
    paso(pagina, 'Cambio el nombre y el precio, guardo y veo "Producto actualizado."')

    fila = productos.fila(f"RUB-{sello}")
    expect(fila).to_contain_text(nuevo)
    expect(fila).to_contain_text("S/ 45.90")
    paso(pagina, "Su fila muestra el nombre y el precio nuevos")


def test_a6_desactivar_y_reactivar(pagina, pantalla, sello):
    """Desactivar y reactivar un producto"""
    nombre = f"Bruma Fijadora {sello}"
    api.crear_producto(nombre, f"BRU-{sello}")
    productos = _entrar(pagina, pantalla)
    shell = Shell(pagina)

    escribir(productos.buscador, nombre)
    productos.boton_de(nombre, "Desactivar").click()
    dialogo = shell.confirmacion.dialogo("Desactivar producto")
    expect(dialogo).to_contain_text("¿Desactivar este producto? Dejará de mostrarse en el catálogo público.")
    paso(pagina, 'Presiono "Desactivar" y el panel me pide confirmar')

    shell.confirmacion.aceptar("Desactivar producto", "Desactivar")
    expect(shell.aviso).to_have_text("Producto desactivado.")
    expect(productos.fila(nombre)).to_contain_text("Inactivo")
    paso(pagina, 'Confirmo, veo "Producto desactivado." y la fila dice "Inactivo"')

    productos.boton_de(nombre, "Reactivar").click()
    expect(shell.confirmacion.dialogo("Reactivar producto")).to_be_visible()
    paso(pagina, 'Presiono "Reactivar" y el panel me pide confirmar')

    shell.confirmacion.aceptar("Reactivar producto", "Reactivar")
    expect(shell.aviso).to_have_text("Producto reactivado.")
    expect(productos.fila(nombre)).to_contain_text(re.compile(r"\bActivo"))
    expect(productos.fila(nombre)).not_to_contain_text("Inactivo")
    paso(pagina, 'Confirmo, veo "Producto reactivado." y la fila vuelve a "Activo"')
