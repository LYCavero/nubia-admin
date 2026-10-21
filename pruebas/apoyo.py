"""Herramientas comunes de los recorridos: modo, pasos con captura y vigilancia.

- ``MODO``: ``rapido`` (por defecto) o ``demo``, desde la variable ``NUBIA_MODO``.
- ``escribir``: teclea letra por letra, más lento en modo demo.
- ``paso``: toma la captura del paso, lo anota para el reporte y falla si
  hubo errores de consola, respuestas 4xx/5xx desde el paso anterior, scroll
  horizontal a 390 px o textos cortados en la pantalla (ver
  ``textos_cortados``).
- ``permitir_error``: declara una respuesta de error que el recorrido espera
  (por ejemplo, el 401 de un login con contraseña incorrecta).
"""

import os
import re
import time
from dataclasses import dataclass, field
from pathlib import Path

MODO = os.environ.get("NUBIA_MODO", "rapido").strip().lower()
if MODO not in ("rapido", "demo"):
    raise ValueError(f"NUBIA_MODO debe ser 'rapido' o 'demo' (recibido: {MODO!r})")
ES_DEMO = MODO == "demo"

PANTALLAS = {
    "escritorio": {"width": 1440, "height": 900},
    "celular": {"width": 390, "height": 844},
}

# Ritmo del modo demo: lo bastante lento para ver cada acción.
LENTITUD_MS = 600 if ES_DEMO else 0
DEMORA_TECLA_MS = 120 if ES_DEMO else 0
PAUSA_PASO_S = 0.9 if ES_DEMO else 0


@dataclass
class Paso:
    numero: int
    descripcion: str
    captura: str  # ruta relativa a la carpeta de resultados
    ok: bool = True


@dataclass
class Recorrido:
    """Lo que el reporte muestra de un recorrido en una pantalla."""

    codigo: str
    titulo: str
    pantalla: str
    carpeta: Path  # carpeta de resultados de la corrida
    pasos: list = field(default_factory=list)
    estado: str = "en curso"  # "pasó", "falló"
    error: str = ""
    video: str = ""
    captura_falla: str = ""
    duracion: float = 0.0
    inicio: float = field(default_factory=time.monotonic)
    permitidos: list = field(default_factory=list)
    errores: list = field(default_factory=list)
    revisados: int = 0

    @property
    def identificador(self):
        return f"{self.codigo}-{self.pantalla}"

    @property
    def carpeta_capturas(self):
        return self.carpeta / "capturas" / self.identificador


# Recorrido en ejecución: lo fija el fixture ``pagina`` de conftest.py.
actual = None
# Todos los recorridos de la corrida, en orden, para el reporte.
recorridos = []


def pausa(segundos=None):
    """Pausa visible solo en modo demo."""
    if ES_DEMO:
        time.sleep(PAUSA_PASO_S if segundos is None else segundos)


def escribir(campo, texto):
    """Escribe como una persona: borra lo que hubiera y teclea letra por letra
    (lento en modo demo)."""
    campo.fill("")
    campo.click()
    campo.press_sequentially(str(texto), delay=DEMORA_TECLA_MS)


def rellenar(campo, texto):
    """Rellena un campo de golpe, para pasos de preparación."""
    campo.fill(str(texto))


def permitir_error(estado, fragmento_url):
    """El recorrido espera una respuesta ``estado`` en una URL que contiene ``fragmento_url``."""
    actual.permitidos.append((int(estado), fragmento_url))


def _permitido(estado, url):
    return any(estado == e and fragmento in url for e, fragmento in actual.permitidos)


def vigilar(page):
    """Anota errores de consola, excepciones de JavaScript y respuestas 4xx/5xx."""
    recorrido = actual

    def al_responder(respuesta):
        if respuesta.status >= 400 and not _permitido(respuesta.status, respuesta.url):
            recorrido.errores.append(f"HTTP {respuesta.status} en {respuesta.url}")

    def al_mensaje(mensaje):
        if mensaje.type != "error":
            return
        texto = mensaje.text
        url = (mensaje.location or {}).get("url", "")
        # Chrome repite en consola cada respuesta con error; si la respuesta
        # estaba permitida, su eco en la consola también lo está.
        codigo = re.search(r"status of (\d{3})", texto)
        if codigo and any(int(codigo.group(1)) == e for e, _ in recorrido.permitidos):
            return
        recorrido.errores.append(f"Consola: {texto} ({url})")

    def al_fallar_script(error):
        recorrido.errores.append(f"JavaScript: {error}")

    page.on("response", al_responder)
    page.on("console", al_mensaje)
    page.on("pageerror", al_fallar_script)


def verificar_errores():
    """Falla si aparecieron errores nuevos desde la última revisión."""
    nuevos = actual.errores[actual.revisados:]
    actual.revisados = len(actual.errores)
    assert not nuevos, "Errores en la página:\n" + "\n".join(nuevos)


def ruta_descarga(nombre):
    """Dónde guardar un archivo descargado por el recorrido en curso."""
    carpeta = actual.carpeta / "descargas" / actual.identificador
    carpeta.mkdir(parents=True, exist_ok=True)
    return carpeta / nombre


def _hay_scroll_horizontal(page):
    """Intenta desplazar la página hacia la derecha y vuelve a su lugar."""
    return page.evaluate(
        """() => {
            const x = window.scrollX, y = window.scrollY;
            window.scrollTo(x + 40, y);
            const movio = window.scrollX > x;
            window.scrollTo(x, y);
            return movio;
        }"""
    )


# Busca, entre los elementos visibles, textos que no entran en su caja:
# - etiquetas (<label>) que ocupan más de una línea dentro de una fila de dos
#   columnas (.admin-fields-row) o que se salen de su caja;
# - selectores cuyo texto elegido no entra en el ancho disponible (el
#   navegador lo corta con "…" sin avisar);
# - campos de texto cuyo valor o texto de ayuda no entra;
# - botones cuyo texto se sale de su caja.
# Devuelve una lista de descripciones legibles.
_SCRIPT_TEXTOS_CORTADOS = r"""
(raiz) => {
  const lienzo = document.createElement('canvas').getContext('2d');
  const anchoTexto = (texto, estilo) => {
    lienzo.font = `${estilo.fontStyle} ${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
    return lienzo.measureText(texto).width;
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const e = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && e.visibility !== 'hidden';
  };
  const nombre = (el) => {
    const etiqueta = el.id && document.querySelector(`label[for="${el.id}"]`);
    return (etiqueta && etiqueta.textContent.trim()) || el.getAttribute('aria-label')
      || el.getAttribute('placeholder') || el.textContent.trim().slice(0, 40) || el.tagName.toLowerCase();
  };
  const problemas = [];
  for (const el of raiz.querySelectorAll('label, select, input, button')) {
    if (!visible(el)) continue;
    const e = getComputedStyle(el);
    const relleno = parseFloat(e.paddingLeft) + parseFloat(e.paddingRight)
      + parseFloat(e.borderLeftWidth) + parseFloat(e.borderRightWidth);
    const caja = el.getBoundingClientRect().width;
    if (el.tagName === 'LABEL') {
      const alto = parseFloat(e.lineHeight) || parseFloat(e.fontSize) * 1.5;
      if (el.closest('.admin-fields-row') && el.getBoundingClientRect().height > alto * 1.5) {
        problemas.push(`La etiqueta "${el.textContent.trim()}" ocupa más de una línea`);
      } else if (el.scrollWidth > el.clientWidth + 1) {
        problemas.push(`La etiqueta "${el.textContent.trim()}" no entra en su caja`);
      }
    } else if (el.tagName === 'SELECT') {
      const opcion = el.options[el.selectedIndex];
      if (!opcion) continue;
      const flecha = 20;  // la flecha nativa del selector
      const disponible = caja - relleno - flecha;
      if (anchoTexto(opcion.text, e) > disponible + 1) {
        problemas.push(`El selector "${nombre(el)}" corta su texto "${opcion.text}"`);
      }
    } else if (el.tagName === 'INPUT') {
      if (!['text', 'email', 'number', 'password', 'search', ''].includes(el.type)) continue;
      const texto = el.value || el.placeholder;
      if (!texto || el.type === 'password') continue;
      const icono = el.type === 'number' ? 18 : 0;  // flechas del campo numérico
      if (anchoTexto(texto, e) > caja - relleno - icono + 1) {
        problemas.push(`El campo "${nombre(el)}" corta su texto "${texto}"`);
      }
    } else if (el.scrollWidth > el.clientWidth + 1) {
      problemas.push(`El botón "${nombre(el)}" corta su texto`);
    }
  }
  return problemas;
}
"""


def textos_cortados(page, raiz="body"):
    """Lista los textos cortados o partidos dentro de ``raiz`` (selector CSS)."""
    return page.locator(raiz).first.evaluate(_SCRIPT_TEXTOS_CORTADOS)


def revisar_textos(page, raiz="body"):
    """Falla si hay textos cortados dentro de ``raiz``."""
    problemas = textos_cortados(page, raiz)
    assert not problemas, "Textos cortados en la pantalla:\n" + "\n".join(problemas)


def paso(page, descripcion):
    """Cierra un paso del recorrido: pausa (demo), captura, registro y vigilancia."""
    pausa()
    numero = len(actual.pasos) + 1
    actual.carpeta_capturas.mkdir(parents=True, exist_ok=True)
    archivo = actual.carpeta_capturas / f"{numero:02d}.png"
    page.screenshot(path=str(archivo))
    registro = Paso(numero, descripcion, archivo.relative_to(actual.carpeta).as_posix())
    actual.pasos.append(registro)
    if actual.pantalla == "celular" and _hay_scroll_horizontal(page):
        actual.errores.append(f"La página tiene scroll horizontal a 390 px ({page.url})")
    for problema in textos_cortados(page):
        actual.errores.append(f"{problema} ({page.url})")
    try:
        verificar_errores()
    except AssertionError:
        registro.ok = False
        raise
