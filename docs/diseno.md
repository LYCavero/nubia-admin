# Guía de diseño de Nubia

Vale para las dos webs: la tienda (`nubia-web`) y el panel administrativo (`nubia-admin`). Las dos
tienen una copia idéntica de este archivo en `docs/diseno.md`: si cambias una, cambia la otra.

**Esta guía describe el diseño que ya está aprobado** (las pantallas presentadas en el avance 2,
con capturas en `docs/capturas-manual/` de la carpeta del proyecto). Estandarizar significa unificar
fuentes, colores y medidas **sin cambiar la identidad de cada pantalla**: si una regla de esta guía
obliga a que una pantalla aprobada se vea distinta, la que está mal es la regla, y se corrige aquí.
Un cambio visible de diseño se acuerda primero con el equipo y después se escribe en esta guía.

Sirve para dos cosas:

1. **Crear pantallas nuevas** que se vean parte de la misma marca.
2. **Revisar código que llega de otro lado**, por ejemplo cambios que alguien hizo en su repositorio
   personal, antes de integrarlo (sección 9).

## 1. Variables (`static/css/tokens.css`)

Todo valor de diseño (fuente, color, borde, sombra, espacio) se declara **una sola vez** en
`static/css/tokens.css`, que el layout base carga antes que cualquier otro CSS. El resto de los
archivos solo usa `var(--...)`. Ningún otro CSS escribe un nombre de fuente, un color de marca en
hexadecimal ni un radio o sombra "a mano".

```css
:root {
  /* Fuentes */
  --fuente-texto: 'Sora', system-ui, sans-serif;
  --fuente-titulo: 'Fraunces', Georgia, serif;
  --fuente-ticket: 'Courier New', monospace;

  /* Colores */
  --magenta: #e6007e;
  --magenta-oscuro: #b4005f;
  --magenta-suave: #fce4f1;
  --ciruela: #7a0040;          /* fondos oscuros de marca: barra lateral del admin */
  --ciruela-oscuro: #4a0029;
  --crema: #fdf6f3;            /* fondo cálido del panel de formularios del login */
  --texto: #1a1a1a;
  --texto-suave: #6b6b6b;
  --borde: #ececec;
  --fondo: #ffffff;
  --fondo-suave: #fafafa;
  --exito: #10b981;
  --aviso: #f59e0b;
  --error: #e53e5e;

  /* Bordes redondeados */
  --radio-chico: 8px;     /* etiquetas, miniaturas */
  --radio-campo: 10px;    /* campos de formulario, selectores */
  --radio-tarjeta: 16px;  /* tarjetas, paneles, modales */
  --radio-boton: 999px;   /* botones y chips: forma de píldora */

  /* Sombras */
  --sombra-tarjeta: 0 2px 10px rgba(0, 0, 0, .06);
  --sombra-elevada: 0 8px 24px rgba(0, 0, 0, .10);       /* hover, menús, modales */
  --sombra-magenta: 0 6px 18px rgba(230, 0, 126, .30);   /* solo botón principal en hover */

  /* Espacios: múltiplos de 4 */
  --espacio-1: 4px;  --espacio-2: 8px;  --espacio-3: 12px; --espacio-4: 16px;
  --espacio-5: 24px; --espacio-6: 32px; --espacio-7: 48px; --espacio-8: 64px;

  /* Layout */
  --ancho-max: 1280px;
  --transicion: .2s ease;
}

body { font-family: var(--fuente-texto); color: var(--texto); background: var(--fondo); }
```

## 2. Fuentes

Solo se usan **dos fuentes**, las dos de Google Fonts:

| Fuente | Para qué | Pesos |
|---|---|---|
| **Sora** | Todo: texto, menús, botones, formularios, títulos de sección, precios | 400 texto · 500 etiquetas · 600 botones · 700 títulos y precios |
| **Fraunces** | Solo títulos destacados: el título grande del hero, frases de marca, el título de una página especial | 600 (normal y cursiva) |

Excepción: la **boleta** usa `--fuente-ticket` para imitar un ticket impreso.

No se usan otras fuentes (Poppins, Inter, Segoe UI, Arial, Plus Jakarta Sans, Playfair…).

Se cargan una sola vez, en el `<head>` del layout base (en el admin, también en `login.html`,
que no extiende `base.html`):

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&family=Fraunces:ital,opsz,wght@0,9..144,600;1,9..144,600&display=swap">
```

| Uso | Tamaño (escritorio / celular) | Fuente y peso |
|---|---|---|
| Título destacado | 40 px / 28 px | Fraunces 600 |
| Título de página (`h1`) | 32 px / 24 px | Sora 700 |
| Título de sección (`h2`) | 24 px / 20 px | Sora 700 |
| Subtítulo (`h3`) | 18 px | Sora 600 |
| Texto | 16 px | Sora 400 |
| Texto secundario, etiquetas de campo | 14 px | Sora 400/500 |
| Notas, textos legales | 12 px | Sora 400 |

Interlineado: 1.5 para texto, 1.2 para títulos. Sin mayúsculas sostenidas en párrafos; solo en
etiquetas cortas (por ejemplo, "NUEVA COLECCIÓN") con `letter-spacing: .08em`.

**Cursiva**: solo con Fraunces, que se carga también en cursiva (por ejemplo, "menos ruido" dentro
de un título destacado o el eslogan del pie). Sora **nunca** va en cursiva: no está cargada y el
navegador la inclinaría de forma artificial. Para resaltar una palabra dentro de un texto en Sora,
usa `--magenta` o peso 700, no cursiva.

## 3. Colores

| Variable | Uso |
|---|---|
| `--magenta` | Color de la marca: botón principal, enlaces, precios destacados, íconos activos |
| `--magenta-oscuro` | Botón principal en hover o presionado; fondo del pie de página |
| `--magenta-suave` | Fondos de avisos, etiquetas, filas seleccionadas |
| `--ciruela` / `--ciruela-oscuro` | Fondos oscuros de marca: barra lateral del admin (degradado vertical de una a otra) |
| `--crema` | Fondo del panel del formulario en el login del admin |
| `--texto` / `--texto-suave` | Texto principal / secundario |
| `--borde` | Bordes y separadores |
| `--fondo` / `--fondo-suave` | Fondo de tarjetas y páginas / secciones alternas |
| `--exito` / `--aviso` / `--error` | Confirmaciones / advertencias y stock bajo / errores y eliminar |

Hay **un solo magenta**. `#e91e63`, `#db1375`, `#e91e8c`, `#e4007c`, `#e6007a` y parecidos se
reemplazan por `var(--magenta)`. Los degradados de marca van de `--magenta` a `--magenta-oscuro`.
El admin puede usar violeta, ámbar y menta, pero solo en gráficos y etiquetas de estado.

## 4. Logo

El logo es la imagen `static/img/logo.png` (la palabra "nubia" en magenta). Se usa esa imagen en
todos lados: encabezado de la tienda (40 px de alto; 32 px en celular), barra lateral del admin,
login y boleta. No se escribe "nubia" con una fuente para imitarlo.

Sobre un fondo oscuro (barra lateral del admin, lado izquierdo del login) el logo va **en blanco**,
con `filter: brightness(0) invert(1)` sobre la misma imagen, sin placa blanca detrás.

## 5. Layout

- Contenido centrado con `max-width: var(--ancho-max)` y márgenes laterales de 24 px (16 px en
  celular).
- Separación entre secciones de una página: `--espacio-7` (48 px); en celular, `--espacio-6`.
- Puntos de corte: celular hasta 640 px, tableta hasta 1024 px, escritorio desde 1025 px. Se
  diseña y se revisa a **1440 px** y a **390 px**.
- Rejilla de productos: 4 columnas en escritorio, 3 en tableta, 2 en celular, con 24 px de
  separación (16 px en celular).

## 6. Componentes

La tienda y el admin comparten fuentes, colores y variables, pero **cada uno conserva la forma de
sus componentes aprobados**. Donde una medida difiere, la tabla lo dice. El catálogo detallado de
componentes del admin está en `docs/componentes.md` del repositorio `nubia-admin`.

### Barras y encabezados (tienda)

| Pieza | Diseño |
|---|---|
| Barra de anuncio | 34 px de alto, fondo `--magenta`, texto blanco 13 px Sora 600, centrado |
| Encabezado | Fondo blanco, 88 px de alto (64 px en celular), borde inferior `--borde`. Logo a la izquierda, buscador al centro, cuenta/puntos/carrito a la derecha |
| Buscador | Campo de píldora (`--radio-boton`) con fondo `--fondo-suave`, 48 px de alto, botón de lupa circular negro |
| Menú de navegación | 44 px de alto, enlaces Sora 500 15 px en `--texto`; hover y activo en `--magenta` |
| Saludo de cuenta | Dos líneas como máximo: "Hola," arriba y el nombre abajo; los puntos van como etiqueta, no como texto suelto |
| Insignia del carrito | Círculo `--magenta` de 18 px con el número en blanco 11 px Sora 700 |
| Migas de pan | 14 px, `--texto-suave`, separador "/", el último elemento en `--texto` |
| Pie de página | Degradado de `--magenta` a `--magenta-oscuro`, texto blanco; títulos de columna Sora 700 16 px, enlaces Sora 400 15 px |

### Barra lateral y cabecera (admin)

| Pieza | Diseño |
|---|---|
| Barra lateral | 260 px de ancho, degradado vertical de `--ciruela` a `--ciruela-oscuro`, texto blanco al 82 %. Logo en blanco arriba con "Panel administrativo" debajo (blanco al 60 %). Etiquetas de grupo ("PRINCIPAL", "CATÁLOGO") en blanco al 42 %. Hover: fondo blanco al 8 %. Ítem activo: degradado de `--magenta` a `--magenta-oscuro`, texto blanco y `--sombra-magenta`. La tarjeta de "Cerrar sesión" es translúcida (blanco al 7 %, borde blanco al 10 %) con texto blanco |
| Login | Mitad izquierda: fondo oscuro ciruela con el logo en blanco y la tarjeta "Panel administrativo · Nubia". Mitad derecha: fondo `--crema` con el formulario; el título es el logo |
| Indicadores (tarjetas con número) | Línea de color arriba; ícono en un cuadrado suave del color del indicador. Los del panel de control usan el cuadrado de color sólido con el ícono en blanco |
| Cabecera de pantalla | Título `h1` Sora 700 24 px, subtítulo 14 px `--texto-suave`, acciones (botones) a la derecha |

### Botones

| Variante | Diseño |
|---|---|
| Principal | Fondo `--magenta`, texto blanco, Sora 600 15 px, alto 44 px, padding horizontal 24 px. Hover: fondo `--magenta-oscuro` y `--sombra-magenta`. **Tienda**: forma de píldora (`--radio-boton`). **Admin**: esquinas de `--radio-campo` (10 px), como en el diseño aprobado |
| Secundario | Fondo blanco, borde 1.5 px y texto `--magenta`. Hover: fondo `--magenta-suave` |
| Texto (enlace) | Sin fondo ni borde, texto `--magenta` Sora 600, subrayado en hover |
| Peligro | Como el secundario pero con `--error` |
| Tamaños | Normal 44 px · Grande 52 px (acción final: "Confirmar pedido") · Chico 36 px (tablas, tarjetas compactas) |
| Deshabilitado | Opacidad .5, sin hover, `cursor: not-allowed` |

Un botón con ícono lleva el ícono a la izquierda y 8 px de separación. En celular, el botón de
acción final ocupa todo el ancho.

### Campos de formulario

- Alto 44 px, borde 1 px `--borde`, `--radio-campo`, texto 16 px (evita el zoom automático en
  celular), padding horizontal 14 px.
- Etiqueta encima del campo: 14 px Sora 500 `--texto`. Obligatorio: asterisco `--magenta`.
- Foco: borde `--magenta` y sombra `0 0 0 3px var(--magenta-suave)`.
- Error: borde `--error` y mensaje debajo en 13 px `--error`.
- Casillas y radios: color `accent-color: var(--magenta)`.

### Tarjetas

| Tipo | Diseño |
|---|---|
| Tarjeta genérica | Fondo `--fondo`, borde 1 px `--borde`, `--radio-tarjeta`, `--sombra-tarjeta`, padding 24 px (16 px en celular) |
| Tarjeta de producto | Imagen cuadrada (1:1) con fondo `--fondo-suave` y la foto en `object-fit: contain`; debajo: marca 12 px en mayúsculas `--texto-suave`, nombre 15 px Sora 500 (máximo 2 líneas), precio Sora 700 18 px, botón principal chico de ancho completo. Hover: `--sombra-elevada` |
| Tarjeta de resumen (checkout, perfil) | Tarjeta genérica; filas "concepto — monto" con el total en Sora 700 20 px `--magenta` |
| Tarjeta de indicador (admin) | Tarjeta genérica con línea de color arriba, número en Sora 700 22 px y etiqueta 13 px `--texto-suave` |

### Etiquetas y chips

- Etiqueta de estado: `--radio-chico`, 12 px Sora 600, padding 2 px 8 px, fondo suave del color
  del estado con el texto en el color fuerte (por ejemplo, "Procesando" en ámbar, "Entregado" en
  verde).
- Chip de filtro o categoría: píldora (`--radio-boton`), borde `--borde`; seleccionado con fondo
  `--magenta-suave` y texto `--magenta`.

### Avisos y mensajes

- Mensaje en página (éxito, error, aviso): tarjeta con fondo suave del color, borde izquierdo de
  4 px del color fuerte, ícono a la izquierda, texto 14 px.
- Notificación flotante (por ejemplo, "Agregado al carrito"): abajo al centro, fondo `--texto`,
  texto blanco, `--radio-campo`, desaparece sola a los 3 segundos.

### Paneles y modales

- Panel lateral (carrito): 400 px de ancho (todo el ancho en celular), fondo blanco, entra desde la
  derecha con `--transicion`, fondo detrás oscurecido `rgba(0,0,0,.45)`.
- Modal: `--radio-tarjeta`, `--sombra-elevada`, ancho máximo 560 px, botón de cerrar arriba a la
  derecha; acciones abajo a la derecha (principal a la derecha).

### Tablas (admin)

Las medidas exactas están en `docs/componentes.md` del admin. En resumen: encabezado con fondo `--fondo-suave`, 13 px Sora 600 `--texto-suave`; filas de 52 px con borde
inferior `--borde`; hover de fila `--fondo-suave`; acciones al final con botones chicos o íconos.

### Carruseles

Flechas circulares de 40 px (fondo blanco, `--sombra-tarjeta`, ícono `--texto`) y puntos
indicadores de 8 px (`--borde`; el activo, `--magenta` y alargado a 24 px).

### Íconos y movimiento

- Íconos de línea (no rellenos) de 20 px, color `currentColor`. Un solo set por web.
- Transiciones de `--transicion` en hover y apertura de paneles. Las animaciones de entrada al hacer
  scroll son suaves (aparecer y subir 16 px) y nunca ocultan contenido si el JavaScript falla.

## 7. Celular

Toda pantalla se revisa a **390 px**: sin scroll horizontal, texto mínimo 14 px (16 px en
campos), botones y enlaces tocables de al menos 44 px de alto, menú principal en un panel lateral.

## 8. Antes de dar por terminada una pantalla

1. Solo Sora y Fraunces (o Courier en la boleta). En DevTools, el `font-family` calculado de
   cualquier texto empieza por una de esas.
2. Solo colores, radios, sombras y espacios de las variables de la sección 1.
3. El logo es `logo.png`.
4. Botones, campos, tarjetas, etiquetas y avisos siguen la sección 6.
5. Se ve bien a 1440 px y a 390 px, sin errores en la consola.

## 9. Revisión de código que llega de otro repositorio

Cuando alguien trae pantallas o funciones hechas fuera de estos repositorios (por ejemplo, desde su
repositorio personal), **no se copian tal cual**. Antes de integrarlas:

**Arquitectura y seguridad**

1. La pantalla no consulta la base de datos (nada de `pymysql`, `Model.query` ni SQL en la web):
   pide los datos a la API. Si el endpoint no existe, se crea primero en el backend, con sus tests.
2. No hay contraseñas, claves de API ni cadenas de conexión en el código. Si las hubo y se
   publicaron, se dan por expuestas y se revocan.
3. Ningún `url_for` apunta a rutas que no existen en la web que la recibe, y ningún JavaScript
   llama a rutas inexistentes.
4. La sesión del cliente usa el token de la API, no una sesión propia con datos de la base.

**Diseño**

5. Las plantillas extienden `base.html`; no traen su propio encabezado, pie ni `<head>` completo.
6. Se borran sus `@import` y `<link>` de fuentes; sus `font-family` pasan a `var(--fuente-...)`.
7. Sus colores pasan a las variables: cualquier magenta o rosado de marca a `--magenta` y
   familia; grises a `--texto`, `--texto-suave` o `--borde`.
8. Sus radios, sombras y espacios pasan a la escala de la sección 1 (al valor más cercano).
9. Sus botones, campos, tarjetas y avisos se ajustan a la sección 6, aunque "se vean bien" con su
   propio estilo.
10. Ningún texto visible dice "Aruma": la marca es Nubia.
11. Se revisa a 1440 px y a 390 px con Playwright, con la página recorrida hasta abajo.
