# Módulo: Autenticación y Control de Sesión

**Estado:** Operativo  
**Ruta Frontend:** `/login`, `/select-branch`  
**Servicio Principal:** [`src/services/authService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/authService.js)  
**Scripts SQL:** [`src/database/schema_RH.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/schema_RH.sql)

---

## 1. Propósito y Alcance

Proveer un mecanismo seguro de autenticación en dos etapas para los empleados de la organización, garantizando que cada acción operativa quede contextualizada en una **sucursal específica** y bajo los permisos asignados al rol del colaborador.

---

## 2. Flujo de Trabajo (Workflow en 2 Pasos)

```mermaid
sequenceDiagram
    autonumber
    actor Empleado
    participant UI as Login.jsx / SelectBranch.jsx
    participant Auth as authService.js
    participant BD as Supabase (schema_RH.sql)

    Empleado->>UI: Ingresa identificador (código/DNI) y contraseña
    UI->>Auth: login(identificador, metodo, password)
    Auth->>BD: RPC sp_login_empleado(...)
    Note over BD: Valida credenciales, estado activo y genera token
    BD-->>Auth: Retorna datos de empleado y token temporal
    Auth-->>UI: Almacena token y redirige a /select-branch

    UI->>Auth: getSucursalesPorToken(token)
    Auth->>BD: RPC fn_sucursales_por_token(token)
    BD-->>UI: Lista de sucursales autorizadas para el empleado
    Empleado->>UI: Selecciona sucursal de trabajo
    UI->>Auth: seleccionarSucursal(token, id_sucursal)
    Auth->>BD: RPC sp_seleccionar_sucursal(...)
    Note over BD: Vincula sucursal a la sesión y activa el contexto
    BD-->>Auth: Retorna sesión completa (empresa, rol, foto, tema)
    Auth-->>UI: Guarda sesión en sessionStorage y notifica evento
    UI-->>Empleado: Redirige a /dashboard
```

---

## 3. Componentes Involucrados

- [`Login.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/pages/login/Login.jsx): Pantalla inicial de acceso con soporte para teclado numérico y validación de campos.
- [`SelectBranch.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/pages/login/SelectBranch.jsx): Selección de sucursal autorizada.
- [`useSession.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/hooks/useSession.js): Hook global para consultar y sincronizar los datos de la sesión activa (`token`, `id_empleado`, `rol`, `id_sucursal`, etc.).
- [`InactivityTimeout.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/InactivityTimeout.jsx): Componente envolvente que monitorea inactividad del usuario y ejecuta logout preventivo.
- [`AppSidebar.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/AppSidebar.jsx): Renderiza el menú lateral consultando dinámicamente `authService.getMenuPorToken(token)` (`fn_menu_por_token`).

---

## 4. Reglas de Negocio Específicas

1. **Sesión Única:** El sistema valida si el empleado ya posee una sesión activa no cerrada. En caso de sesiones huérfanas, el sistema provee el procedimiento de liberación segura.
2. **Contexto Obligatorio:** Ningún empleado puede acceder a rutas protegidas (`ProtectedRoute`) sin haber seleccionado previamente una sucursal válida.
3. **Tema Visual por Sucursal:** Cada sucursal tiene configurado un tema visual (`sucursal_thema`), el cual se aplica automáticamente a la interfaz al iniciar jornada.
