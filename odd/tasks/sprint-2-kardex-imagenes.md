# Sprint 2 (ampliación): kardex valorizado e imágenes de productos

## Objetivo

Separar el kardex del inventario como módulo propio y valorizado (HU22, RF16, UC21), y permitir
subir la imagen de un producto al crearlo o editarlo (HU03, Cloudinary). Alcance acordado el
26/09/2026 a partir del manual SCALI; trazado en el Excel de artefactos Scrum (ítems 37–39 del
Product Backlog, tareas T30–T35 del Sprint Backlog, cronograma 5.6 y 5.7).

## Por qué

El kardex actual es un log de unidades dentro de la pantalla de Inventario. Un kardex registra
cada entrada y salida con su costo y su saldo en unidades y en soles; sin costos no hay stock
valorizado ni reportes de costo (Sprint 5). Las imágenes hoy solo pueden cargarse como URL a mano.

## Alcance

- Backend (`Integrador-software-Sistema-ecommerce`, rama `feat/kardex-imagenes` desde
  `integration`): costos en `kardex_movimientos` y `lotes_productos`, costo promedio ponderado,
  endpoint de kardex valorizado con filtros y exportación a Excel, recálculo del kardex por
  comando, subida de imágenes a Cloudinary.
- Admin (`nubia-admin`, rama `feat/kardex-imagenes` desde `main`): pantalla Kardex propia en el
  menú, retiro de la pestaña kardex de Inventario, costo unitario en el ingreso de lotes, campo de
  imagen en el modal de producto.
- Fuera: stock valorizado y reportes (Sprint 5), comprobantes (Sprint 4), `nubia-web`.

## Decisiones

- Costeo por promedio ponderado móvil por producto (como SCALI). Entradas al costo unitario del
  lote; salidas y ajustes negativos al costo promedio vigente; ajustes positivos al costo promedio
  vigente.
- `productos.precio_costo` sigue siendo el precio de compra de referencia que edita el usuario;
  el costo promedio vive en una columna nueva `productos.costo_promedio`.
- Movimientos históricos sin costo: el comando `flask kardex recalcular` los valoriza con el
  `precio_costo` del producto y recalcula saldos en orden cronológico.
- Imágenes: el backend recibe el archivo y lo sube a Cloudinary; nunca el navegador. JPG, PNG o
  WEBP, máximo 5 MB. Sin credenciales configuradas, el endpoint responde 503 con un mensaje claro.
- TDD: off (regla de máquina). Tests solo a pedido; se hacen verificaciones funcionales.
- RDD: off (decidido por defecto).

## Tareas

- [x] T1 — Backend: kardex valorizado (migración, servicio, endpoints, exportación, comando).
  Ruta: delegado (writer; 4+ archivos). Commit `5f7ee2a`.
- [x] T2 — Backend: subida de imágenes a Cloudinary. Ruta: delegado (mismo writer que T1).
  Commit `1d6db1e`.
- [x] T3 — Admin: pantalla Kardex, retiro de la pestaña en Inventario, costo en el ingreso.
  Ruta: delegado (writer; 3+ archivos). Commit `07d525f`.
- [x] T4 — Admin: campo de imagen en el modal de producto. Ruta: delegado (mismo writer que T3).
  Commit `d4c59c3`.
- [x] T5 — Verificación de punta a punta en el navegador y cierre del documento. Ruta: inline.
  Hallazgos corregidos por un writer delegado: backend `93d8c4a`, admin `b46451f`.

- [x] T6 — Guardar en `productos.imagen` solo la ruta (`nubia/productos/<id>.<ext>`) y que el
  backend arme la URL pública (`imagen_url`) en un solo lugar, para imágenes de Cloudinary y
  para los nombres locales antiguos. El admin deja de resolver URLs por su cuenta. Pedido por el
  usuario el 26/09/2026, con los PR #4 (backend) y #6 (admin) todavía abiertos. Ruta: delegado
  (writer; dos repos). Commits: backend `9cf8cf8`, admin `60cb8a4`.

## Criterios de aceptación

Los de HU22 y HU03 en `docs/Nubia - Artefactos Scrum (Avance 2).xlsx`.

## Verificación

- `flask db upgrade` aplica sin errores y `flask kardex recalcular` deja saldos coherentes.
- `curl` contra `:5050`: kardex con costos, filtros, exportación `.xlsx`, subida de imagen
  (503 sin credenciales, 400 con tipo o tamaño inválido).
- Navegador en `:5002`: menú Kardex, ingreso con costo, modal de producto con imagen.

## Progreso

- 26/09/2026: documento creado; ramas `feat/kardex-imagenes` creadas en backend y admin.
- 26/09/2026: T1 y T2 hechas. Evidencia observada por el writer (instancia en `:5055`, porque
  `:5050` no estaba levantado): respaldo `mysqldump` previo; `flask db upgrade`, `downgrade` y
  `upgrade` sin errores; `flask kardex recalcular` actualizó 54 movimientos de 16 productos, y la
  segunda corrida actualizó 0 (idempotente); lote de 20 u a S/ 8 más lote de 10 u a S/ 12 dejó un
  promedio de 9,3333, y una salida de 12 u quedó en S/ 112,00 con un saldo de S/ 168,00; la
  exportación `.xlsx` devolvió 200 con 13 columnas; la subida de imágenes respondió 503 sin
  credenciales, 400 con un `.txt` renombrado y 413 en JSON con más de 5 MB; el preflight CORS
  desde `:5002` devolvió 200. Pendiente: subida real (201) a Cloudinary, se prueba en T5. Quedaron
  datos de prueba en el producto 16 (SKU-100): dos lotes y una salida.
- 26/09/2026: T3 a T5 hechas. Prueba en el navegador (`:5002` contra `:5050`, 1440 px):
  - Kardex filtrado por "Labial Liquido Mate Teddy": entrada de 40 u a S/ 19,50 da S/ 780,00;
    tras -6, +10, -5 y -2 el saldo queda en 37 u y S/ 721,50, que cuadra a mano. El resumen
    muestra el stock, el costo promedio y el saldo valorizado.
  - "Exportar a Excel" descargó `kardex-2026-09-26.xlsx` con 5 filas (respeta el filtro) y 13
    columnas.
  - Subida real a Cloudinary: `POST /productos/imagen` con un PNG de 64×64 devolvió 201 y una
    URL de `res.cloudinary.com`, y la vista previa aparece en el modal. Queda una imagen de
    prueba en `nubia/productos` de Cloudinary.
  - El modal de ingreso prellena el costo unitario (19,50) desde `precio_costo`.
  - Consola del navegador: 0 errores.
- Hallazgos de T5, corregidos:
  1. Regresión: los productos sembrados guardan `imagen` como un nombre de archivo suelto
     (`maybelline-teddy.png`) y la validación nueva los rechazaba, así que no se podía editar
     ningún producto. Ahora se aceptan esos nombres y el admin los resuelve contra
     `:5050/static/img/productos/`. Comprobado: editar y guardar "Labial Liquido Mate Teddy"
     muestra "Producto actualizado." y las miniaturas cargan.
  2. Los costos nulos se mostraban como "S/ 0.00"; ahora se muestran como "—".
  3. La tabla del kardex desbordaba a 1440 px. Con un producto filtrado ocupa 1113 de 1113 px;
     sin filtro conserva el scroll horizontal interno.
- Contexto: otra sesión reemplazó los datos de la BD durante el trabajo (los movimientos 1–54
  se borraron y entraron datos de ejemplo del 55 al 86, sin costo). `flask kardex recalcular`
  valorizó 29 movimientos.
- Detalle menor sin corregir: en Inventario, el desplegable de búsqueda de productos queda
  abierto detrás del modal de ingreso.
- Siguiente: la decisión de push y PR es del usuario. Después siguen los comprobantes (Sprint
  4) y las compras (Sprint 5).
- 26/09/2026: T6 hecha.
  - La migración `7c8abbdba720` normalizó 1 fila: la imagen del "Protector Solar Facial SPF50",
    subida desde el admin, quedó como `nubia/productos/kp112he9vaczvjyikhxy.webp`.
  - Subir una imagen devuelve `{url, ruta, public_id}`.
  - `imagen_url` aparece en `GET/PUT /admin/productos` y en `/public/productos`, tanto en el
    listado como en el detalle.
  - Las rutas con `..` responden 400.
  - En el navegador cargan las 17 miniaturas, 16 locales y 1 de Cloudinary (80×80).
  - Hallazgo sin tocar: las rutas JSON del monolito antiguo (`/api/productos` y
    `/api/carrito/obtener` en `app/routes.py`) exponen `imagen` sin `imagen_url`. Es código
    transitorio.
