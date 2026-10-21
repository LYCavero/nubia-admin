# Documentación al día — panel administrativo

Revisa los commits de una rama y deja `docs/` al día con lo que cambió en el código, incluidas
las capturas. Se corre antes de abrir un PR (ver "Antes de abrir un PR" en `CLAUDE.md`).

## Parámetros

- **Rango:** $ARGUMENTS (opcional). Hash, rango (`abc123..def456`) o rama. Sin argumento:
  `main..HEAD`, es decir, los commits propios de la rama actual.

## Instrucciones

1. **Ver qué commits ya están documentados.** Leer `docs/commits-documentados.md` y separar los
   commits del rango que ya figuran ahí. Si todos figuran, avisar y terminar. Si algunos sí,
   decir cuáles y seguir solo con los demás.

2. **Leer los cambios.**
   ```bash
   git log --oneline <rango>
   git diff --stat <rango>
   git diff <rango> -- app.py templates static .env.example requirements.txt
   ```

3. **Clasificar cada cambio con esta tabla.** Si ningún archivo del rango aparece en la columna
   de la izquierda, informar "Estos commits no cambian nada documentado" y terminar.

   | Cambio en el código | Documento afectado |
   |---|---|
   | Pantalla o ruta nueva o modificada en `app.py` o `templates/` | `docs/pantallas.md` (tabla "Resumen" y la sección de la pantalla) |
   | Llamada nueva o distinta a la API en `static/js/` | `docs/pantallas.md` (columna "Endpoints") |
   | Qué ve o puede hacer cada rol (`static/js/shell.js`, permisos) | `docs/roles-y-permisos.md` |
   | Sesión, token o manejo de la sesión vencida (`api.js`, `auth.js`) | `docs/README.md` ("Sesión") |
   | Cómo se comporta una pantalla (botones, modales, mensajes) | `docs/recorridos.md` y su recorrido en `pruebas/` |
   | Cambio visible en una pantalla o en su CSS | Captura nueva en `docs/assets/pantallas/` (ver "Capturas" en `docs/README.md`) |
   | Componente `admin-*` nuevo o modificado | `docs/componentes.md` |
   | `static/css/tokens.css` o una regla de diseño compartida | `docs/diseno.md` y la misma edición en `nubia-web/docs/diseno.md` |
   | Variable nueva en `.env.example` | `README.md` (variables de entorno) |
   | Arreglo de algo listado en pendientes, o hallazgo nuevo sin arreglar | `docs/pendientes.md` |
   | Nueva convención de trabajo | `CLAUDE.md` |

   Un mismo commit puede tocar varios documentos.

4. **Si cambió algo visible, regenerar las capturas** y revisar el diff de imágenes:
   ```powershell
   $env:NUBIA_CAPTURAS="1"; .\.venv\Scripts\python.exe -m pytest pruebas -k capturas; Remove-Item Env:NUBIA_CAPTURAS
   ```
   Si la pantalla es nueva, agregarla primero a `pruebas/recorridos/test_capturas_docs.py` y
   referenciar su imagen desde `docs/pantallas.md`.

5. **Si el cambio depende de un endpoint nuevo del backend**, verificar que figure en
   `Integrador-software-Sistema-ecommerce/docs/api.md` y avisarlo en el reporte si falta.

6. **Leer cada documento afectado** y ubicar la sección exacta que cambia.

7. **Presentar el reporte y esperar confirmación** antes de editar:

   ```markdown
   ## Documentación — `<rango>`

   ### Cambios de código relevantes
   - `archivo` — qué cambió

   ### Documentación a actualizar
   1. `docs/pantallas.md` — sección "<pantalla>": qué cambia
   2. `docs/assets/pantallas/NN-<pantalla>.png` — captura nueva
   3. ...

   ### Otros repos
   - `nubia-web/docs/diseno.md` o `docs/api.md` del backend — qué revisar (o "ninguno")

   ¿Procedo con los cambios?
   ```

8. **Con la confirmación, editar** cada documento. Los documentos describen cómo funciona el
   panel hoy, en español neutro y sin fechas del tipo "el día X se cambió": la historia está
   en git.

9. **Registrar los commits** en `docs/commits-documentados.md`, una fila por rama o grupo:
   `| AAAA-MM-DD | hashes cortos (rama) | resumen del cambio | documentos actualizados |`.
   Si el rango no requirió cambios, no se registra.

10. **Commitear la documentación como último commit propio de la rama**
    (`docs: actualiza la documentación de <tema>`), antes de integrar la base.

## Ejemplos

```
/nubia-doc-commit
/nubia-doc-commit HEAD~3..HEAD
/nubia-doc-commit abc1234
```
