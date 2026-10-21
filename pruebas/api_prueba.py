"""Llamadas directas a la API de prueba, solo para preparar datos.

Los recorridos hacen todo por la pantalla. Cuando un recorrido necesita datos
que no son su foco (por ejemplo, un lote por vencer para ver las alertas), los
crea con estas funciones, con el usuario administrador del seed, antes de
empezar sus pasos.
"""

import json
import urllib.error
import urllib.request
from datetime import date, timedelta

import preparar_entorno

ADMIN = {"email": "admin@aruma.com", "password": preparar_entorno.CONTRASENAS_SEED["SEED_ADMIN_PASSWORD"]}

_token_admin = None


def llamar(metodo, ruta, cuerpo=None, token=None):
    """Devuelve ``(estado, json)`` de ``metodo ruta`` en la API de prueba."""
    datos = json.dumps(cuerpo).encode("utf-8") if cuerpo is not None else None
    pedido = urllib.request.Request(f"{preparar_entorno.URL_API}{ruta}", data=datos, method=metodo)
    pedido.add_header("Content-Type", "application/json")
    if token:
        pedido.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(pedido, timeout=15) as respuesta:
            return respuesta.status, json.loads(respuesta.read() or b"null")
    except urllib.error.HTTPError as error:
        return error.code, json.loads(error.read() or b"null")


def _admin():
    global _token_admin
    if _token_admin is None:
        estado, cuerpo = llamar("POST", "/auth/admin/login", ADMIN)
        assert estado == 200, f"No pude iniciar sesión como administrador en la API de prueba: {cuerpo}"
        _token_admin = cuerpo["data"]["access_token"]
    return _token_admin


def _ok(estado, cuerpo, que):
    assert estado < 300 and cuerpo and cuerpo.get("success"), f"No pude {que}: HTTP {estado} {cuerpo}"
    return cuerpo.get("data")


def id_por_nombre(ruta, nombre, campo_id):
    datos = _ok(*llamar("GET", ruta, token=_admin()), f"leer {ruta}")
    for fila in datos:
        if fila["nombre"] == nombre:
            return fila[campo_id]
    raise AssertionError(f"No encontré {nombre!r} en {ruta}")


def crear_marca(nombre):
    return _ok(*llamar("POST", "/admin/marcas", {"nombre": nombre}, _admin()), f"crear la marca {nombre}")


def crear_categoria(nombre):
    return _ok(*llamar("POST", "/admin/categorias", {"nombre": nombre}, _admin()), f"crear la categoría {nombre}")


def crear_producto(nombre, sku, categoria="Cuidado Capilar", marca="L'Oreal", precio=30.0, costo=12.0, minimo=5):
    cuerpo = {
        "nombre": nombre,
        "sku": sku,
        "id_categoria": id_por_nombre("/admin/categorias", categoria, "id_categoria"),
        "id_marca": id_por_nombre("/admin/marcas", marca, "id_marca"),
        "precio_venta": precio,
        "precio_costo": costo,
        "stock_minimo": minimo,
        "descripcion": None,
        "imagen": None,
    }
    return _ok(*llamar("POST", "/admin/productos", cuerpo, _admin()), f"crear el producto {sku}")


def crear_lote(id_producto, codigo, cantidad, dias_para_vencer, costo=12.0):
    cuerpo = {
        "id_producto": id_producto,
        "codigo_lote": codigo,
        "cantidad": cantidad,
        "fecha_vencimiento": (date.today() + timedelta(days=dias_para_vencer)).isoformat(),
        "costo_unitario": costo,
    }
    return _ok(*llamar("POST", "/admin/lotes", cuerpo, _admin()), f"crear el lote {codigo}")


def desactivar_producto(id_producto):
    return _ok(*llamar("DELETE", f"/admin/productos/{id_producto}", token=_admin()), "desactivar el producto")


def registrar_salida(id_producto, cantidad, motivo="Venta de mostrador"):
    cuerpo = {"id_producto": id_producto, "cantidad": cantidad, "motivo": motivo}
    return _ok(*llamar("POST", "/admin/inventario/salidas", cuerpo, _admin()), "registrar la salida")
