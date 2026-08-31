# Plan de Implementación: Módulo CRUD de Bancos

## Objetivo

Implementar un módulo para la gestión (CRUD) de la tabla `bancos`, utilizando un estilo similar al módulo de `Empleados`. Además, añadir la columna `billetera` a la tabla en la base de datos de Supabase sin afectar los datos existentes.

## Script SQL (Supabase)

Como solicitaste, aquí está el script `ALTER` para agregar la columna. Dado que ya tienes datos, agregaremos la columna permitiendo valores nulos inicialmente (o con un valor por defecto si lo prefieres, pero `VARCHAR` normalmente permite nulos sin problemas).

```sql
ALTER TABLE bancos
ADD COLUMN billetera VARCHAR(12);
```

## User Review Required

> [!WARNING]
> Debes ejecutar el script SQL directamente en la consola SQL de tu panel de Supabase antes de que comencemos con el código React, para que la API ya exponga este campo.

## Open Questions

- ¿Deseas que el campo `billetera` permita solo números (por ejemplo, para cuentas Yape/Plin/teléfono) o texto alfanumérico?
- ¿El campo `billetera` es obligatorio al crear un Banco o puede dejarse en blanco?

## Proposed Changes

### Servicios

#### [NEW] `src/services/bancoService.js`

- Implementación de `listarBancos`, `crearBanco`, `actualizarBanco` (y `eliminarBanco` o desactivación lógica).
- Utilizará el cliente de Supabase configurado en el proyecto.

### Vistas (Componentes)

#### [NEW] `src/views/admin/BancosAdmin.jsx`

- Componente para listar, crear y editar Bancos, muy similar a `EmployeeAdmin.jsx`.
- **Validaciones en tiempo real:** Se implementarán manejadores de estado (ej. `handleChange`) que validen los campos mientras se digita:
  - `nombre`: Requerido.
  - `abreviatura`: Requerido, máximo 12 caracteres.
  - `billetera`: Máximo 12 caracteres.

### Enrutamiento y Navegación

#### [MODIFY] `src/routes.js`

- Registrar la nueva ruta `/admin/bancos` para que renderice `BancosAdmin`.

#### [MODIFY] `src/_nav.jsx`

- Agregar un ítem en el sidebar (menú lateral) apuntando a la ruta de Bancos, agrupado en la sección de Administración.

## Verification Plan

### Manual Verification

- Solicitar al usuario ejecutar el script SQL y confirmar el cambio.
- Navegar a la ruta `/admin/bancos`.
- Escribir en el formulario y ver cómo los mensajes de error/validación reaccionan inmediatamente (tiempo real) si se superan los límites de caracteres o se dejan vacíos.
- Guardar y editar un registro para comprobar persistencia.

# Optimización de Carga del Menú Dinámico

Este plan describe los pasos a seguir para evitar que el menú se vuelva a consultar desde la base de datos cada vez que se recarga la página, almacenándolo en el lado del cliente y cargándolo una única vez por sesión.

## Problema Técnico a Resolver

Actualmente, el menú se obtiene a través de `authService.getMenuPorToken(token)` en el `useEffect` de `AppSidebar.jsx`. Para formatear este menú para CoreUI (con `buildMenuTree`), se inyectan componentes de React (`<CIcon />`, `CNavItem`, etc.), los cuales **no pueden ser guardados directamente** en caché (`sessionStorage`) ya que no son serializables a texto plano (JSON).

## Solución y Pasos a Seguir

La solución consiste en guardar en caché **la respuesta original de la base de datos** (antes de inyectar componentes de React).

### 1. Modificar `src/components/AppSidebar.jsx`

- Se actualizará el hook `useEffect` que se encarga de cargar el menú.
- **Paso 1:** Al montarse el componente, revisaremos si existe la clave `session_raw_menu` en el `sessionStorage`.
- **Paso 2:**
  - **Si existe (caché hit):** Parseamos el JSON y se lo pasamos a `buildMenuTree` para que construya los componentes de React localmente, sin hacer petición de red.
  - **Si no existe (caché miss):** Realizamos la petición `authService.getMenuPorToken(token)`, guardamos el resultado crudo en `sessionStorage` (con `JSON.stringify`), y luego llamamos a `buildMenuTree`.

### 2. Comprobación del Logout en `src/hooks/useSession.js`

- Actualmente el método `logoutSession` utiliza `sessionStorage.clear()`. Esto es ideal, ya que al cerrar sesión se limpiará automáticamente nuestra nueva variable `session_raw_menu`, forzando a que el siguiente usuario deba volver a consultar su menú a la base de datos. No se requieren cambios aquí.

## Preguntas Abiertas

> [!NOTE]
> Todo está claro y es completamente factible con una pequeña modificación en `AppSidebar.jsx`. ¿Apruebas este plan para que proceda a realizar el cambio?
