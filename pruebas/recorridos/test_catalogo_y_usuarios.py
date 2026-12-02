"""A7 y A11 de docs/recorridos.md."""

from playwright.sync_api import expect

from apoyo import escribir, paso
from conftest import iniciar_sesion
from paginas.marcas_categorias import MarcasCategorias
from paginas.shell import Shell
from paginas.usuarios import Usuarios


def _crear_editar_eliminar(pagina, pantalla_mc, panel, nuevo, entidad, campos, nombre, nombre_editado):
    """Crea, edita y elimina una marca o una categoría, con su aviso en cada paso."""
    shell = Shell(pagina)
    titulo, femenino = entidad
    articulo = "Nueva" if femenino else "Nuevo"
    nuevo.click()
    dialogo = pantalla_mc.dialogo(f"{articulo} {titulo.lower()}")
    expect(dialogo).to_be_visible()
    escribir(dialogo.get_by_label("Nombre", exact=True), nombre)
    for etiqueta, valor in campos.items():
        escribir(dialogo.get_by_label(etiqueta, exact=True), valor)
    paso(pagina, f"Lleno el formulario «{articulo} {titulo.lower()}»")
    dialogo.get_by_role("button", name="Guardar").click()
    expect(shell.aviso).to_have_text(f"{titulo} creada.")
    expect(pantalla_mc.fila(panel, nombre)).to_be_visible()
    paso(pagina, f'Guardo, veo "{titulo} creada." y aparece en el listado')

    pantalla_mc.fila(panel, nombre).get_by_role("button", name="Editar").click()
    dialogo = pantalla_mc.dialogo(f"Editar {titulo.lower()}")
    expect(dialogo.get_by_label("Nombre", exact=True)).to_have_value(nombre)
    escribir(dialogo.get_by_label("Nombre", exact=True), nombre_editado)
    dialogo.get_by_role("button", name="Guardar").click()
    expect(shell.aviso).to_have_text(f"{titulo} actualizada.")
    expect(pantalla_mc.fila(panel, nombre_editado)).to_be_visible()
    paso(pagina, f'Edito el nombre, veo "{titulo} actualizada." y el nombre nuevo')

    pantalla_mc.fila(panel, nombre_editado).get_by_role("button", name="Eliminar").click()
    confirmar = f"Eliminar {titulo.lower()}"
    expect(shell.confirmacion.dialogo(confirmar)).to_contain_text("Esta acción no se puede deshacer.")
    paso(pagina, "Presiono «Eliminar» y el panel me pide confirmar")
    shell.confirmacion.aceptar(confirmar, "Eliminar")
    expect(shell.aviso).to_have_text(f"{titulo} eliminada.")
    expect(pantalla_mc.fila(panel, nombre_editado)).to_have_count(0)
    paso(pagina, f'Confirmo, veo "{titulo} eliminada." y ya no está en el listado')


def test_a7_marcas_y_categorias(pagina, pantalla, sello):
    """Marcas y categorías"""
    iniciar_sesion(pagina)
    Shell(pagina).ir_a("Marcas y categorías", pantalla)
    mc = MarcasCategorias(pagina)
    expect(mc.pestana_marcas).to_have_attribute("aria-selected", "true")
    expect(mc.fila(mc.listado_marcas, "L'Oreal")).to_be_visible()
    paso(pagina, 'Entro a Marcas y categorías: la pestaña "Marcas" muestra "L\'Oreal"')

    _crear_editar_eliminar(
        pagina, mc, mc.listado_marcas, mc.nueva_marca, ("Marca", True),
        {"País de origen": "Corea del Sur"}, f"Marca {sello}", f"Marca Editada {sello}",
    )

    mc.pestana_categorias.click()
    expect(mc.listado_categorias).to_be_visible()
    expect(mc.listado_marcas).to_be_hidden()
    expect(mc.fila(mc.listado_categorias, "Cuidado Capilar")).to_be_visible()
    paso(pagina, 'Abro la pestaña "Categorías" y veo "Cuidado Capilar"')

    _crear_editar_eliminar(
        pagina, mc, mc.listado_categorias, mc.nueva_categoria, ("Categoría", True),
        {"Descripción": "Productos para el contorno de ojos"}, f"Ojos {sello}", f"Ojos y Cejas {sello}",
    )


def test_a11_usuarios(pagina, pantalla, sello):
    """Crear, editar y dar de baja un usuario"""
    shell = Shell(pagina)
    iniciar_sesion(pagina)
    shell.ir_a("Usuarios", pantalla)
    usuarios = Usuarios(pagina)
    usuarios.nuevo.click()
    dialogo = usuarios.dialogo("Nuevo usuario")
    expect(dialogo).to_be_visible()
    paso(pagina, 'Presiono "Nuevo usuario" y se abre el formulario')

    email = f"lucia.{sello.lower()}@prueba.nubia.pe"
    usuarios.completar(
        dialogo,
        {
            "nombre": "Lucía",
            "apellido": "Recorrido",
            "email": email,
            "telefono": "987654321",
            "rol": "Personal",
            "contrasena": "Clave2026segura",
        },
    )
    paso(pagina, "Lleno los datos de la nueva usuaria con el rol Personal")
    dialogo.get_by_role("button", name="Guardar").click()
    expect(shell.aviso).to_have_text("Usuario creado.")
    escribir(usuarios.buscador, email)
    fila = usuarios.fila(email)
    expect(fila).to_contain_text("Lucía Recorrido")
    expect(fila).to_contain_text("Personal")
    expect(fila).to_contain_text("Activo")
    paso(pagina, 'Guardo, veo "Usuario creado." y su fila con rol Personal y Activo')

    usuarios.boton_de(email, "Editar").click()
    dialogo = usuarios.dialogo("Editar usuario")
    expect(dialogo.get_by_label("Email", exact=True)).to_have_value(email)
    escribir(dialogo.get_by_label("Apellido", exact=True), "Recorrido Editada")
    dialogo.get_by_role("button", name="Guardar").click()
    expect(shell.aviso).to_have_text("Usuario actualizado.")
    expect(usuarios.fila(email)).to_contain_text("Lucía Recorrido Editada")
    paso(pagina, 'Cambio el apellido, veo "Usuario actualizado." y el apellido nuevo')

    usuarios.boton_de(email, "Desactivar").click()
    expect(shell.confirmacion.dialogo("Desactivar usuario")).to_contain_text("No podrá volver a iniciar sesión")
    paso(pagina, 'Presiono "Desactivar" y el panel me pide confirmar')
    shell.confirmacion.aceptar("Desactivar usuario", "Desactivar")
    expect(shell.aviso).to_have_text("Usuario desactivado.")
    expect(usuarios.fila(email)).to_contain_text("Inactivo")
    paso(pagina, 'Confirmo, veo "Usuario desactivado." y su fila dice "Inactivo"')
