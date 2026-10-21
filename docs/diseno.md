# Guía de diseño de Nubia

Vale para las dos webs: la tienda (`nubia-web`) y el panel administrativo (`nubia-admin`). Las dos
tienen una copia idéntica de este archivo en `docs/diseno.md`: si cambias una, cambia la otra.

El objetivo es que cualquier pantalla nueva se vea parte de la misma marca: las mismas fuentes,
los mismos colores y los mismos componentes. Antes de crear o revisar una pantalla, léela.

## 1. Fuentes

Solo se usan **dos fuentes**, las dos de Google Fonts:

| Fuente | Para qué | Pesos |
|---|---|---|
| **Sora** | Todo: texto, menús, botones, formularios, títulos de sección, precios | 400 texto · 500 etiquetas · 600 botones · 700 títulos y precios |
| **Fraunces** | Solo títulos destacados: el título grande del hero, frases de marca, el título de una página especial | 600 |

Excepción: la **boleta** usa `Courier New` para imitar un ticket impreso.

No se usan otras fuentes (Poppins, Inter, Segoe UI, Arial, Plus Jakarta Sans, Playfair…). Si
copias un CSS de otro lado, cambia su `font-family` por las variables de abajo.

### Cómo se cargan

Una sola vez, en el `<head>` del layout base (`base.html`; en el admin, también en `login.html`
porque no extiende `base.html`):

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,600&display=swap">
```

### Tamaños

| Uso | Tamaño | Fuente y peso |
|---|---|---|
| Título destacado | 40 px (28 px en celular) | Fraunces 600 |
| Título de página (`h1`) | 32 px (24 px en celular) | Sora 700 |
| Título de sección (`h2`) | 24 px (20 px en celular) | Sora 700 |
| Subtítulo (`h3`) | 18 px | Sora 600 |
| Texto | 16 px | Sora 400 |
| Texto secundario, etiquetas | 14 px | Sora 400/500 |
| Notas, textos legales | 12 px | Sora 400 |

## 2. Colores

| Variable | Valor | Uso |
|---|---|---|
| `--magenta` | `#e6007e` | Color de la marca: botones principales, enlaces, precios destacados, íconos activos |
| `--magenta-oscuro` | `#b4005f` | Botón principal al pasar el mouse o al presionar |
| `--magenta-suave` | `#fce4f1` | Fondos de avisos, etiquetas, filas seleccionadas |
| `--texto` | `#1a1a1a` | Texto principal |
| `--texto-suave` | `#6b6b6b` | Texto secundario |
| `--borde` | `#ececec` | Bordes y separadores |
| `--fondo` | `#ffffff` | Fondo de tarjetas y páginas |
| `--fondo-suave` | `#fafafa` | Fondo de secciones alternas |
| `--exito` | `#10b981` | Confirmaciones |
| `--aviso` | `#f59e0b` | Advertencias, stock bajo |
| `--error` | `#e53e5e` | Errores, eliminar |

Hay **un solo magenta**. No uses `#e91e63`, `#db1375`, `#e91e8c`, `#e4007c` ni otros parecidos:
reemplázalos por `var(--magenta)`.

El admin puede usar además colores para gráficos y estados de inventario (violeta, ámbar, menta),
pero solo en gráficos y etiquetas de estado, nunca en botones ni títulos.

## 3. Variables CSS

Las fuentes y los colores se declaran **una sola vez**, en `static/css/tokens.css`, que el layout
base carga antes que cualquier otro CSS. El resto de los archivos solo usa las variables:

```css
:root {
  --fuente-texto: 'Sora', system-ui, sans-serif;
  --fuente-titulo: 'Fraunces', Georgia, serif;
  --fuente-ticket: 'Courier New', monospace;

  --magenta: #e6007e;
  --magenta-oscuro: #b4005f;
  --magenta-suave: #fce4f1;
  --texto: #1a1a1a;
  --texto-suave: #6b6b6b;
  --borde: #ececec;
  --fondo: #ffffff;
  --fondo-suave: #fafafa;
  --exito: #10b981;
  --aviso: #f59e0b;
  --error: #e53e5e;

  --radio-boton: 999px;
  --radio-tarjeta: 16px;
  --radio-campo: 10px;
}

body { font-family: var(--fuente-texto); color: var(--texto); }
```

Ningún otro CSS escribe un `font-family` con un nombre de fuente ni un color de marca en
hexadecimal: siempre `var(--...)`.

## 4. Logo

El logo es la imagen `static/img/logo.png` (la palabra "nubia" en magenta). Se usa esa imagen en
todos lados: encabezado de la tienda, panel administrativo, login y boleta. No se escribe "nubia"
con una fuente para imitarlo.

## 5. Componentes

| Componente | Cómo se ve |
|---|---|
| Botón principal | Fondo `--magenta`, texto blanco, Sora 600, bordes redondeados (`--radio-boton`). Al pasar el mouse, `--magenta-oscuro` |
| Botón secundario | Fondo blanco, borde y texto `--magenta` |
| Tarjeta | Fondo `--fondo`, borde `--borde`, radio `--radio-tarjeta`, sombra suave |
| Campo de formulario | Borde `--borde`, radio `--radio-campo`, 16 px. Al enfocarlo, borde `--magenta` |
| Precio | Sora 700, `--texto`; el precio anterior tachado en `--texto-suave` |
| Aviso de éxito o error | Fondo suave del color de estado, texto oscuro, ícono a la izquierda |

## 6. Celular

Toda pantalla se revisa también a **390 px** de ancho: sin scroll horizontal, textos legibles
(mínimo 14 px) y botones de al menos 44 px de alto.

## 7. Antes de dar por terminada una pantalla

1. Usa solo Sora y Fraunces (o Courier en la boleta). En DevTools, el `font-family` calculado de
   cualquier texto empieza por una de esas.
2. Usa solo los colores de la tabla, mediante variables.
3. El logo es `logo.png`.
4. Se ve bien a 1440 px y a 390 px.
5. Los botones y tarjetas siguen la sección 5.
