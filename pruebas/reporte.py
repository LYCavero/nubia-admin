"""Reporte HTML de una corrida de recorridos.

Un solo archivo, ``reporte.html``, junto a las carpetas ``capturas/`` y
``videos/``: todas las rutas son relativas, así que la carpeta de la corrida
se puede mover o comprimir entera.
"""

from datetime import datetime
from html import escape

ESTILO = """
:root {
  --magenta: #e6007e; --magenta-suave: #fce4f1; --texto: #1a1a1a; --texto-suave: #6b6b6b;
  --borde: #ececec; --fondo-suave: #fafafa; --exito: #10b981; --error: #e53e5e;
  --radio-tarjeta: 16px; --radio-chico: 8px;
}
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Sora', system-ui, sans-serif; color: var(--texto); background: var(--fondo-suave); }
header { background: #fff; border-bottom: 1px solid var(--borde); padding: 24px 32px; }
h1 { font-family: 'Fraunces', Georgia, serif; color: var(--magenta); margin: 0 0 6px; font-size: 28px; }
.resumen { color: var(--texto-suave); margin: 0; }
.cifras { display: flex; gap: 12px; margin-top: 14px; flex-wrap: wrap; }
.cifra { background: var(--fondo-suave); border: 1px solid var(--borde); border-radius: 999px; padding: 6px 14px; font-size: 14px; }
.cifra.ok { color: var(--exito); } .cifra.mal { color: var(--error); }
main { max-width: 1280px; margin: 0 auto; padding: 24px 32px 48px; }
nav.indice { background: #fff; border: 1px solid var(--borde); border-radius: var(--radio-tarjeta); padding: 16px 20px; margin-bottom: 24px; }
nav.indice table { border-collapse: collapse; width: 100%; font-size: 14px; }
nav.indice td, nav.indice th { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--borde); }
nav.indice a { color: var(--texto); }
.recorrido { background: #fff; border: 1px solid var(--borde); border-radius: var(--radio-tarjeta); padding: 20px; margin-bottom: 20px; }
.recorrido h2 { margin: 0; font-size: 18px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.etiqueta { font-size: 12px; font-weight: 600; padding: 3px 10px; border-radius: 999px; }
.etiqueta.paso-ok { background: #e7f8f1; color: var(--exito); }
.etiqueta.paso-mal { background: #fde8ec; color: var(--error); }
.etiqueta.pantalla { background: var(--magenta-suave); color: var(--magenta); }
.meta { color: var(--texto-suave); font-size: 13px; margin: 6px 0 14px; }
.error { background: #fde8ec; color: #8a1730; border-radius: var(--radio-chico); padding: 10px 14px; white-space: pre-wrap; font-size: 13px; }
ol.pasos { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
ol.pasos li { border: 1px solid var(--borde); border-radius: var(--radio-chico); overflow: hidden; background: var(--fondo-suave); }
ol.pasos li.mal { border-color: var(--error); }
ol.pasos img { display: block; width: 100%; height: 150px; object-fit: cover; object-position: top; background: #fff; }
ol.pasos p { margin: 0; padding: 8px 10px; font-size: 13px; }
ol.pasos .numero { color: var(--magenta); font-weight: 700; margin-right: 4px; }
video { margin-top: 14px; max-width: 100%; max-height: 420px; border-radius: var(--radio-chico); border: 1px solid var(--borde); }
a { color: var(--magenta); }
"""


def _segundos(valor):
    return f"{valor:.1f} s"


def _tarjeta(recorrido):
    ok = recorrido.estado == "pasó"
    partes = [
        f'<section class="recorrido" id="{escape(recorrido.identificador)}">',
        "<h2>",
        f"{escape(recorrido.codigo)} · {escape(recorrido.titulo)}",
        f'<span class="etiqueta pantalla">{escape(recorrido.pantalla)}</span>',
        f'<span class="etiqueta {"paso-ok" if ok else "paso-mal"}">{escape(recorrido.estado)}</span>',
        "</h2>",
        f'<p class="meta">{len(recorrido.pasos)} pasos · {_segundos(recorrido.duracion)}</p>',
    ]
    if recorrido.error:
        partes.append(f'<div class="error">{escape(recorrido.error)}</div>')
    partes.append('<ol class="pasos">')
    for paso in recorrido.pasos:
        clase = "" if paso.ok else ' class="mal"'
        partes.append(
            f'<li{clase}><a href="{escape(paso.captura)}" target="_blank">'
            f'<img src="{escape(paso.captura)}" alt="Paso {paso.numero}"></a>'
            f'<p><span class="numero">{paso.numero}.</span>{escape(paso.descripcion)}</p></li>'
        )
    if recorrido.captura_falla:
        partes.append(
            f'<li class="mal"><a href="{escape(recorrido.captura_falla)}" target="_blank">'
            f'<img src="{escape(recorrido.captura_falla)}" alt="Pantalla al fallar"></a>'
            "<p><span class=\"numero\">✗</span>Pantalla en el momento de la falla</p></li>"
        )
    partes.append("</ol>")
    if recorrido.video:
        partes.append(
            f'<video controls preload="metadata" src="{escape(recorrido.video)}"></video>'
            f'<p class="meta"><a href="{escape(recorrido.video)}" target="_blank">Abrir el video</a></p>'
        )
    partes.append("</section>")
    return "\n".join(partes)


def _orden(recorrido):
    numero = int(recorrido.codigo[1:]) if recorrido.codigo[1:].isdigit() else 999
    return numero, 0 if recorrido.pantalla == "escritorio" else 1


def escribir_reporte(carpeta, recorridos, modo, duracion):
    recorridos = sorted(recorridos, key=_orden)
    pasaron = sum(1 for r in recorridos if r.estado == "pasó")
    fallaron = len(recorridos) - pasaron
    fecha = datetime.now().strftime("%d/%m/%Y %H:%M")
    filas = "\n".join(
        f'<tr><td><a href="#{escape(r.identificador)}">{escape(r.codigo)}</a></td>'
        f"<td>{escape(r.titulo)}</td><td>{escape(r.pantalla)}</td>"
        f'<td style="color: var({"--exito" if r.estado == "pasó" else "--error"})">{escape(r.estado)}</td>'
        f"<td>{_segundos(r.duracion)}</td></tr>"
        for r in recorridos
    )
    html = f"""<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Recorridos del panel de Nubia · {escape(fecha)}</title>
<style>{ESTILO}</style>
</head>
<body>
<header>
  <h1>Recorridos del panel administrativo</h1>
  <p class="resumen">Corrida del {escape(fecha)} · modo {escape(modo)} · {_segundos(duracion)} en total</p>
  <div class="cifras">
    <span class="cifra">{len(recorridos)} recorridos</span>
    <span class="cifra ok">{pasaron} pasaron</span>
    <span class="cifra {"mal" if fallaron else ""}">{fallaron} fallaron</span>
  </div>
</header>
<main>
<nav class="indice" aria-label="Índice de recorridos">
<table>
<thead><tr><th>Código</th><th>Recorrido</th><th>Pantalla</th><th>Resultado</th><th>Duración</th></tr></thead>
<tbody>
{filas}
</tbody>
</table>
</nav>
{"".join(_tarjeta(r) for r in recorridos)}
</main>
</body>
</html>
"""
    (carpeta / "reporte.html").write_text(html, encoding="utf-8")
