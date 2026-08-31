# Nubia — Frontend Administrativo

Panel de administracion del sistema Nubia. Consume la API del backend; no
accede a la base de datos directamente.

## Arquitectura del proyecto

Nubia se compone de tres repositorios independientes:

| Repositorio | Rol |
|---|---|
| backend | API y acceso a MySQL. Unica pieza que habla con la base de datos. |
| `nubia-admin` | Este repo. Panel interno: gestion de citas, clientes, inventario. |
| frontend publico | Catalogo y compra para clientes finales. |

## Estado

Repositorio recien inicializado. Pendiente de definir el stack del frontend.

## Requisitos previos

Por definir junto con el stack.

## Puesta en marcha

Por definir junto con el stack.

## Convenciones

- Ramas de trabajo a partir de `main`; los cambios entran por pull request.
- Los secretos y credenciales nunca se versionan: usar `.env` a partir de
  `.env.example`.
