"""A8, A9 y A10 de docs/recorridos.md."""

import re
from datetime import date, timedelta

from playwright.sync_api import expect

import api_prueba as api
from apoyo import escribir, paso, revisar_textos, ruta_descarga
from conftest import iniciar_sesion
from paginas.alertas import Alertas
from paginas.inventario import Inventario
from paginas.kardex import Kardex
from paginas.shell import Shell

# Cada modal de inventario se revisa entero: ninguna etiqueta partida ni texto cortado.
MODAL_ABIERTO = "[role=dialog]:visible"


def _revisar_modal(pagina, dialogo):
    revisar_textos(pagina, MODAL_ABIERTO)
    # En las filas de dos columnas, las dos etiquetas tienen la misma altura (una línea cada una).
    for fila in dialogo.locator(".admin-fields-row").all():
        alturas = {round(e.bounding_box()["height"]) for e in fila.locator("label").all()}
        assert len(alturas) == 1, f"Las etiquetas de una fila del modal tienen alturas distintas: {alturas}"


def test_a8_ingreso_salida_y_ajuste(pagina, pantalla, sello):
    """Mover el inventario de un producto"""
    nombre = f"Corrector Cremoso {sello}"
    api.crear_producto(nombre, f"COR-{sello}", minimo=5, costo=14.0)
    iniciar_sesion(pagina)
    Shell(pagina).ir_a("Inventario", pantalla)
    inventario = Inventario(pagina)
    shell = Shell(pagina)

    expect(inventario.elegir_producto(nombre, nombre)).to_be_visible()
    expect(inventario.stock).to_have_text(Inventario.texto_stock(0, 5))
    paso(pagina, 'Busco el producto, lo elijo y veo su stock "0 / 5"')

    # Ingreso de lote
    inventario.registrar_ingreso.click()
    dialogo = inventario.dialogo("Registrar ingreso de lote")
    expect(dialogo).to_be_visible()
    _revisar_modal(pagina, dialogo)
    paso(pagina, 'Abro "Registrar ingreso": sus etiquetas y campos se leen completos')

    lote = f"L-{sello}"
    escribir(dialogo.get_by_label("Código de lote"), lote)
    escribir(dialogo.get_by_label("Cantidad"), "20")
    dialogo.get_by_label("Fecha de vencimiento").fill((date.today() + timedelta(days=240)).isoformat())
    escribir(dialogo.get_by_label("Costo unitario (S/)"), "15.00")
    paso(pagina, "Lleno el lote, la cantidad 20, el vencimiento y el costo")
    dialogo.get_by_role("button", name="Guardar").click()
    expect(shell.aviso).to_contain_text("Ingreso registrado. Costo promedio:")
    expect(inventario.stock).to_have_text(Inventario.texto_stock(20, 5))
    expect(inventario.lote(lote)).to_be_visible()
    paso(pagina, 'Guardo: veo "Ingreso registrado", el stock en "20 / 5" y el lote en la tabla')

    # Salida
    inventario.registrar_salida.click()
    dialogo = inventario.dialogo("Registrar salida")
    expect(dialogo).to_be_visible()
    _revisar_modal(pagina, dialogo)
    paso(pagina, 'Abro "Registrar salida": todo se lee completo')
    expect(dialogo).to_contain_text("¿Cuándo usar una salida?")
    escribir(dialogo.get_by_label("Cantidad que sale"), "3")
    expect(dialogo.locator("#salida-preview")).to_contain_text(f"Se descontará de: {lote}: 3 u.")
    paso(pagina, 'Escribo 3 y el modal dice de qué lote sale: el que vence primero')
    escribir(dialogo.get_by_label("Motivo"), "Venta de mostrador")
    dialogo.get_by_role("button", name="Registrar").click()
    expect(shell.aviso).to_have_text("Salida registrada.")
    expect(inventario.stock).to_have_text(Inventario.texto_stock(17, 5))
    paso(pagina, 'Registro una salida de 3 y el stock pasa a "17 / 5"')

    # Ajuste: baja de unidades de un lote
    inventario.registrar_ajuste.click()
    dialogo = inventario.dialogo("Registrar ajuste de inventario")
    expect(dialogo).to_be_visible()
    expect(dialogo).to_contain_text("¿Cuándo usar un ajuste?")
    lote_select = dialogo.get_by_label("¿De qué lote?")
    expect(lote_select.locator("option:checked")).to_have_text("Sin lote específico")
    expect(dialogo.get_by_label("Faltan unidades o hay que darlas de baja")).to_be_checked()
    expect(dialogo.locator("#ajuste-nota-lote")).to_have_text("Si no eliges lote, se descuenta del que vence primero.")
    _revisar_modal(pagina, dialogo)
    paso(pagina, 'Abro "Registrar ajuste": explica cuándo usarlo y pregunta "¿Qué pasó?" con dos opciones claras')
    escribir(dialogo.get_by_label("Cantidad de unidades"), "2")
    lote_select.select_option(index=1)
    expect(lote_select.locator("option:checked")).to_contain_text(f"{lote} · 17 u.")
    expect(dialogo.locator("#ajuste-nota-lote")).to_have_text("Se restan las unidades de ese lote.")
    escribir(dialogo.get_by_label("Motivo (mínimo 5 caracteres)"), "Merma por producto dañado")
    _revisar_modal(pagina, dialogo)
    dialogo.get_by_role("button", name="Registrar").click()
    expect(shell.aviso).to_have_text("Ajuste registrado.")
    expect(inventario.stock).to_have_text(Inventario.texto_stock(15, 5))
    paso(pagina, 'Doy de baja 2 unidades del lote y el stock pasa a "15 / 5"')

    # Ajuste: sobrante encontrado en el conteo
    inventario.registrar_ajuste.click()
    dialogo = inventario.dialogo("Registrar ajuste de inventario")
    dialogo.get_by_label("Sobran unidades en el conteo").check()
    escribir(dialogo.get_by_label("Cantidad de unidades"), "1")
    dialogo.get_by_label("¿De qué lote?").select_option(index=1)
    expect(dialogo.locator("#ajuste-nota-lote")).to_have_text("Las unidades se suman a ese lote.")
    escribir(dialogo.get_by_label("Motivo (mínimo 5 caracteres)"), "Conteo físico: apareció 1 unidad")
    dialogo.get_by_role("button", name="Registrar").click()
    expect(shell.aviso).to_have_text("Ajuste registrado.")
    expect(inventario.stock).to_have_text(Inventario.texto_stock(16, 5))
    paso(pagina, 'Registro 1 unidad sobrante del conteo y el stock pasa a "16 / 5"')

    # Baja completa del lote desde la tabla
    pagina.get_by_role("row").filter(has_text=lote).get_by_role("button", name="Dar de baja").click()
    dialogo = inventario.dialogo("Registrar ajuste de inventario")
    expect(dialogo.get_by_label("Cantidad de unidades")).to_have_value("16")
    expect(dialogo.get_by_label("Motivo (mínimo 5 caracteres)")).to_have_value(re.compile(f"Baja del lote {lote}"))
    escribir(dialogo.get_by_label("Motivo (mínimo 5 caracteres)"), f"Baja del lote {lote}: producto dañado")
    dialogo.get_by_role("button", name="Registrar").click()
    expect(shell.aviso).to_have_text("Ajuste registrado.")
    expect(inventario.stock).to_have_text(Inventario.texto_stock(0, 5))
    expect(pagina.locator("#stat-lotes-activos")).to_have_text("0")
    paso(pagina, '"Dar de baja" en la fila del lote abre el ajuste con ese lote y sus 16 unidades; al guardar, el stock queda en "0 / 5"')


def test_a9_kardex_filtrar_y_exportar(pagina, pantalla, sello):
    """Consultar el kardex y exportarlo"""
    nombre = f"Polvo Compacto {sello}"
    producto = api.crear_producto(nombre, f"POL-{sello}", minimo=2)
    api.crear_lote(producto["id_producto"], f"L-{sello}", 10, 300)
    api.registrar_salida(producto["id_producto"], 4)

    iniciar_sesion(pagina)
    Shell(pagina).ir_a("Kardex", pantalla)
    kardex = Kardex(pagina)
    kardex.elegir_producto(nombre, nombre)
    filas = kardex.filas()
    expect(filas).to_have_count(2)
    expect(filas.filter(has_text="Entrada")).to_have_count(1)
    expect(filas.filter(has_text="Salida")).to_have_count(1)
    paso(pagina, "Elijo el producto y veo sus dos movimientos: una entrada y una salida")

    kardex.filtro_tipo.select_option(label="Salida")
    kardex.buscar.click()
    expect(filas).to_have_count(1)
    expect(filas.first).to_contain_text("Salida")
    paso(pagina, 'Filtro por "Salida" y queda solo ese movimiento')

    with pagina.expect_download() as espera:
        kardex.exportar.click()
    descarga = espera.value
    assert descarga.suggested_filename.endswith(".xlsx"), descarga.suggested_filename
    archivo = ruta_descarga(descarga.suggested_filename)
    descarga.save_as(archivo)
    contenido = archivo.read_bytes()
    assert len(contenido) > 0, "El Excel descargado está vacío"
    assert contenido[:2] == b"PK", "El archivo descargado no es un .xlsx (un .xlsx es un zip que empieza con PK)"
    paso(pagina, f"Exporto a Excel y se descarga {descarga.suggested_filename}")


def test_a10_alertas(pagina, pantalla, sello):
    """Ver las alertas de stock bajo y de lotes por vencer"""
    nombre = f"Base Líquida {sello}"
    producto = api.crear_producto(nombre, f"BAS-{sello}", minimo=10)
    lote = f"L-{sello}"
    api.crear_lote(producto["id_producto"], lote, 3, 10)

    iniciar_sesion(pagina)
    Shell(pagina).ir_a("Alertas", pantalla)
    alertas = Alertas(pagina)
    stock_bajo = alertas.fila("Stock bajo el mínimo", nombre)
    celdas = stock_bajo.get_by_role("cell")
    expect(celdas.nth(1)).to_have_text("3")  # stock actual
    expect(celdas.nth(2)).to_have_text("10")  # stock mínimo
    por_vencer = alertas.fila("Lotes por vencer", lote)
    expect(por_vencer).to_contain_text("10 días")
    paso(pagina, 'El producto está en "Stock bajo el mínimo" y su lote en "Lotes por vencer" con "10 días"')

    escribir(alertas.dias, "5")
    expect(por_vencer).to_have_count(0)
    expect(stock_bajo).to_be_visible()
    paso(pagina, "Con una ventana de 5 días el lote ya no aparece; el producto sigue con stock bajo")

    stock_bajo.get_by_role("link", name="Reponer stock").click()
    expect(pagina).to_have_url(re.compile(rf"/inventario\?producto={producto['id_producto']}$"))
    expect(pagina.get_by_role("heading", name=nombre, level=2)).to_be_visible()
    paso(pagina, '"Ver en inventario" me lleva al inventario con el producto elegido')
