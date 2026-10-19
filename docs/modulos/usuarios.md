# Módulo: Empleados y Usuarios del Sistema

**Estado:** Operativo  
**Ruta Frontend:** `/empleados`, `/asignaciones`  
**Vistas:** [`EmployeeAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/EmployeeAdmin.jsx), [`AsignacionesAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/AsignacionesAdmin.jsx)  
**Servicios:** [`src/services/employeeService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/employeeService.js), [`src/services/asignacionesService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/asignacionesService.js)  
**Tablas BD:** `empleados`, `empleado_sucursal`, `sesiones` (en `schema_RH.sql`)

---

## 1. Propósito y Alcance

Administración del personal de la empresa con acceso al sistema (Cajeros, Operadores, Supervisores y Administradores), control de sus credenciales, asignación a sucursales y gestión de perfiles de seguridad.

---

## 2. Funcionalidades Implementadas

- **Gestión de Empleados (CRUD):**
  - Registro de datos personales: nombres, apellidos, tipo y número de documento, teléfono, correo electrónico y cargo.
  - Generación de código único de empleado (`codigo_empleado`).
  - Asignación de rol (`ADMINISTRADOR`, `SUPERVISOR`, `CAJERO`, `OPERADOR`).
  - Habilitación / inhabilitación de acceso (`activo = true/false`).
  - Carga y actualización de fotografía del perfil (`AvatarUpload.jsx`).
- **Asignación de Sucursales:**
  - Vinculación N:M entre empleados y las sucursales donde están autorizados a operar (`empleado_sucursal`).
- **Control de Sesiones Activas:**
  - Visualización del estado de conexión y opción administrativa para forzar liberación de sesión bloqueada.

---

## 3. Reglas de Negocio

1. **Código Único:** El código de empleado y el documento de identidad son estrictamente únicos en la base de datos.
2. **Asignación Mínima:** Para que un empleado pueda iniciar sesión, debe tener al menos una sucursal asignada en estado activo.
3. **Rol Supervisor / Admin:** Los empleados con rol supervisor o sucursal principal (`id_sucursal = 0`) cuentan con privilegios de autorización para desbloqueo de arqueos con diferencia y visualización de todas las cuentas bancarias de la empresa.
