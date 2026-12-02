# Recorridos del panel

Un recorrido es lo que hace una persona del equipo en el panel, contado paso a paso, con lo que
debe ver después de cada paso. Este archivo es la fuente: el código de `pruebas/recorridos/` repite
estos mismos pasos con Playwright, presionando botones y escribiendo como lo haría una persona, y
guarda una captura de cada paso.

Cada recorrido corre en escritorio (1440 px) y en celular (390 px), salvo que diga lo contrario.
En todos, además de lo que se indica:

- la página no muestra errores en la consola ni pide archivos que respondan 4xx o 5xx (salvo los
  que el recorrido espera, como el 401 de una contraseña equivocada);
- a 390 px no hay scroll horizontal;
- ningún texto queda cortado: las etiquetas de los campos que van en dos columnas ocupan una sola
  línea, el texto elegido en un selector se lee completo y ningún botón ni campo corta su texto.
  Esto se revisa en cada paso, también con los modales abiertos.

Los datos salen de la base de prueba sembrada con `flask seed`: un usuario por rol
(`admin@aruma.com`, `personal@aruma.com`, `gerencia@aruma.com`, `especialista@aruma.com`), la
categoría **Cuidado Capilar**, la marca **L'Oreal** y el producto **Crema Facial Hidratante**
(SKU `SKU-002`). Cuando un recorrido necesita otros datos (un producto con lotes, uno inactivo,
uno con stock bajo), los crea antes de empezar, con un código propio para no chocar con los de
otros recorridos. Eso es preparación: no forma parte de lo que se prueba.

## A1. Iniciar sesión

1. Entro a `/login`. → Veo el logo de Nubia y el formulario con "Correo" y "Contraseña".
2. Escribo `admin@aruma.com` y una contraseña equivocada, y presiono "Ingresar al panel". → Sigo
   en el login, veo el aviso "Credenciales inválidas o no autorizado" y mi correo sigue escrito.
3. Escribo la contraseña correcta y presiono "Ingresar al panel". → Llego al panel de control con
   "Bienvenido nuevamente, Admin Aruma". En escritorio, la cabecera dice "Admin Aruma" y
   "Administrador".

## A2. Ver el panel de control

1. Con sesión de administrador, estoy en el panel de control. → Veo las siete tarjetas:
   "Usuarios registrados", "Clientes registrados", "Administradores", "Total de productos",
   "Productos activos", "Productos con bajo stock" y "Lotes por vencer (30 días)", cada una con
   un número.
2. Presiono la tarjeta "Productos con bajo stock". → Llego a "Alertas de inventario".

## A3. Buscar y filtrar productos

Preparación: una categoría y una marca nuevas con un producto activo ("Labial Mate …"), y otro
producto ("Sérum …") desactivado.

1. Entro a "Productos" desde el menú. → Veo "Productos" y, en el listado, "Crema Facial
   Hidratante".
2. Escribo en el buscador el nombre del labial. → El listado muestra solo ese labial.
3. Borro la búsqueda y en "Filtrar por categoría" elijo la categoría nueva. → Aparece el labial y
   ya no aparece "Crema Facial Hidratante".
4. Vuelvo a "Todas las categorías" y en "Filtrar por marca" elijo la marca nueva. → Aparece el
   labial y ya no aparece "Crema Facial Hidratante".
5. Vuelvo a "Todas las marcas" y en "Filtrar por estado" elijo "Inactivo". → Aparece el sérum con
   la etiqueta "Inactivo" y ya no aparece "Crema Facial Hidratante".

## A4. Crear un producto

1. En "Productos" presiono "Nuevo producto". → Se abre el modal "Nuevo producto" con sus campos
   vacíos.
2. Presiono "Guardar" sin llenar nada. → El modal sigue abierto y el navegador marca "Nombre" como
   obligatorio; no se crea nada.
3. Lleno nombre, SKU, precio de venta, categoría "Cuidado Capilar", marca "L'Oreal", precio de
   costo y stock mínimo, y presiono "Guardar". → Se cierra el modal y veo el aviso "Producto
   creado.".
4. Busco el producto por su SKU. → Está en el listado con su nombre, su SKU, su precio y la
   etiqueta "Activo".

## A5. Editar un producto

Preparación: un producto nuevo.

1. En "Productos" busco el producto y presiono "Editar" en su fila. → Se abre "Editar producto"
   con su nombre ya escrito.
2. Cambio el nombre y el precio de venta a 45.90, y presiono "Guardar". → Veo "Producto
   actualizado.".
3. Miro su fila. → Tiene el nombre nuevo y "S/ 45.90".

## A6. Desactivar y reactivar un producto

Preparación: un producto nuevo.

1. En "Productos" busco el producto y presiono "Desactivar". → Se abre "Desactivar producto" con
   "¿Desactivar este producto? Dejará de mostrarse en el catálogo público.".
2. Presiono "Desactivar". → Veo "Producto desactivado." y su fila dice "Inactivo".
3. Presiono "Reactivar". → Se abre "Reactivar producto".
4. Presiono "Reactivar". → Veo "Producto reactivado." y su fila vuelve a decir "Activo".

## A7. Marcas y categorías

1. Entro a "Marcas y categorías". → La pestaña "Marcas" está abierta y veo "L'Oreal".
2. Presiono "Nueva marca", escribo el nombre y el país de origen, y guardo. → Veo "Marca creada."
   y la marca en el listado.
3. Presiono "Editar" en su fila, cambio el nombre y guardo. → Veo "Marca actualizada." y el nombre
   nuevo.
4. Presiono "Eliminar" y confirmo en "Eliminar marca". → Veo "Marca eliminada." y la marca ya no
   está.
5. Abro la pestaña "Categorías". → Veo "Cuidado Capilar".
6. Creo, edito y elimino una categoría igual que la marca. → Veo "Categoría creada.", "Categoría
   actualizada." y "Categoría eliminada.", y al final la categoría ya no está.

## A8. Mover el inventario de un producto

Preparación: un producto nuevo, sin stock, con stock mínimo 5.

1. Entro a "Inventario", escribo el nombre del producto y lo elijo de la lista. → Veo su nombre
   como título y "Stock actual / mínimo" en "0 / 5".
2. Presiono "Registrar ingreso". → Se abre "Registrar ingreso de lote"; todas sus etiquetas y
   campos se leen completos.
3. Escribo el código del lote, la cantidad 20, una fecha de vencimiento futura y el costo, y
   guardo. → Veo "Ingreso registrado. Costo promedio: …", el stock pasa a "20 / 5" y el lote
   aparece en la tabla de lotes.
4. Presiono "Registrar salida". → Se abre "Registrar salida", con todo legible.
5. Escribo la cantidad 3 y el motivo "Venta de mostrador", y registro. → Veo "Salida registrada." y
   el stock pasa a "17 / 5".
6. Presiono "Registrar ajuste". → Se abre "Registrar ajuste de inventario": "Cantidad (+ hallazgo,
   − merma)" y "Lote (opcional)" van lado a lado en una sola línea cada una y el selector de lote
   muestra "Sin lote específico" completo.
7. Escribo −2, elijo el lote y el motivo "Merma por producto dañado", y registro. → Veo "Ajuste
   registrado." y el stock pasa a "15 / 5".

## A9. Consultar el kardex y exportarlo

Preparación: un producto nuevo con un lote de 10 unidades y una salida de 4.

1. Entro a "Kardex", escribo el nombre del producto y lo elijo. → Veo sus dos movimientos: una
   "Entrada" y una "Salida".
2. En "Filtrar por tipo de movimiento" elijo "Salida" y presiono "Buscar". → Queda un solo
   movimiento, la "Salida".
3. Presiono "Exportar a Excel". → Se descarga un archivo `.xlsx` que no está vacío.

## A10. Ver las alertas de stock bajo y de lotes por vencer

Preparación: un producto nuevo con stock mínimo 10 y un lote de 3 unidades que vence en 10 días.

1. Entro a "Alertas". → El producto aparece en "Stock bajo el mínimo" (3 de 10) y su lote en
   "Lotes por vencer" con "10 días".
2. Cambio "Ventana de vencimiento (días)" a 5. → El lote ya no aparece en "Lotes por vencer"; el
   producto sigue en "Stock bajo el mínimo".
3. Presiono "Ver en inventario" en la fila del producto. → Llego a "Inventario" con ese producto
   elegido.

## A11. Crear, editar y dar de baja un usuario

1. Entro a "Usuarios" y presiono "Nuevo usuario". → Se abre "Nuevo usuario".
2. Lleno nombre, apellido, email, teléfono, rol "Personal" y contraseña, y guardo. → Veo "Usuario
   creado." y su fila con el email, el rol "Personal" y "Activo".
3. Presiono "Editar", cambio el apellido y guardo. → Veo "Usuario actualizado." y el apellido
   nuevo.
4. Presiono "Desactivar" y confirmo en "Desactivar usuario". → Veo "Usuario desactivado." y su
   fila dice "Inactivo".

## A12. Cada rol ve solo sus pantallas

1. Inicio sesión como Personal. → En el menú veo "Panel de control", "Productos", "Marcas y
   categorías", "Inventario", "Kardex" y "Alertas", pero no "Usuarios".
2. Entro directo a `/usuarios`. → Veo "Sin acceso" y "Tu rol no tiene acceso a este módulo.".
3. Cierro sesión e inicio como Gerencia. → En el menú solo veo "Panel de control".
4. Entro directo a `/productos`. → Veo "Sin acceso".

(En celular, el menú se mira abriéndolo con "Abrir menú".)

## A13. Usar el menú en el celular

Solo en celular.

1. Inicio sesión como administrador. → Veo el panel de control; el menú lateral está guardado
   fuera de la pantalla y arriba está el botón "Abrir menú".
2. Presiono "Abrir menú". → El menú entra a la pantalla con todas las secciones.
3. Elijo "Productos". → Llego a "Productos" y el menú vuelve a guardarse.

## A14. Cerrar sesión

1. Con sesión de administrador, presiono "Cerrar sesión" (en celular, abriendo antes el menú). →
   Vuelvo al login.
2. Intento entrar directo a `/dashboard`. → Me devuelve al login: la sesión ya no existe.
