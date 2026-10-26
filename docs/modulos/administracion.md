# Módulo: Administración Central y Catálogos Maestros

**Estado:** Operativo  
**Rutas Frontend:** `/empresas`, `/sucursales`, `/bancos`, `/billeteras`, `/tipos-transaccion`, `/conceptos`, `/ticket`, `/comprobantes`, `/admin/menus`  
**Vistas:** Vistas maestras en [`src/views/admin/`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/) y [`src/views/configuracion/`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/configuracion/)  
**Servicios:** Centralizados en [`src/services/`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/)

---

## 1. Propósito y Alcance

Proveer las interfaces de configuración necesarias para mantener la estructura organizacional multi-empresa, la red de sucursales, los catálogos financieros de bancos y billeteras, el configurador de reglas contables de transacciones y los parámetros de impresión térmica de tickets y comprobantes.

---

## 2. Catálogos Maestros Implementados

### 2.1. Estructura Organizacional
- **Empresas ([`CompanyAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/CompanyAdmin.jsx)):** Razón social, RUC, dirección fiscal, teléfono y logo corporativo.
- **Sucursales ([`BranchAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/BranchAdmin.jsx)):** Sedes físicas, dirección, ubigeo, teléfono y configuración del tema visual Bootswatch (`sucursal_thema`) inyectado dinámicamente en el login.

### 2.2. Catálogos Financieros
- **Bancos ([`BancosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/BancosAdmin.jsx)):** Catálogo de entidades bancarias nacionales (nombre y abreviatura comercial).
- **Billeteras Digitales ([`BilleterasAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/BilleterasAdmin.jsx)):** Proveedores de billetera (Yape, Plin, SIP).
- **Tipos de Transacción ([`TipoTransaccionAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/TipoTransaccionAdmin.jsx)):** Define el comportamiento de cada operación (módulo de impacto: Agente, Cuenta Empresa o Ambos; impacto en saldo: Efectivo o Cuenta; naturaleza: Ingreso o Egreso).
- **Conceptos de Caja ([`ConceptosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/ConceptosAdmin.jsx)):** Motivos autorizados para ingresos y egresos de caja chica / ventanilla.

### 2.3. Comprobantes y Plantillas de Ticket
- **Configuración de Tickets ([`TicketConfig.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/configuracion/TicketConfig.jsx)):** Personalización de tickets para impresoras térmicas (ancho 58mm / 80mm, encabezado, pie de página, mostrar u ocultar logo/código QR/huella).
- **Catálogo de Comprobantes ([`ComprobantesAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/ComprobantesAdmin.jsx)):** Definición de tipos de comprobante (Boleta, Factura, Recibo) y correlativo de series por sucursal.

### 2.4. Menú Dinámico y Permisos
- **Administración de Menú ([`MenuAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/MenuAdmin.jsx)):** Mantenimiento del árbol de navegación (`menu_opciones`) y asignación de accesos por rol (`rol_menu_opcion`).

### 2.5. Administración de Personal y Asignación de Sucursales
- **Gestión de Empleados ([`EmployeeAdmin.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/admin/EmployeeAdmin.jsx)):** Mantenimiento de colaboradores (DNI, código, rol, cargo, salario, foto y huella).
- **Modal de Asignación de Sucursales por Empresa:**
  - **Aislamiento Multi-Tenant:** Identificación explícita de la empresa activa en la cabecera del modal (`CBadge` con `session.empresa`) y consulta delimitada por token a través de `fn_listar_todas_sucursales_por_token` y `fn_listar_sucursales_empleado`.
  - **Buscadores Independientes en Tiempo Real:** Campo de búsqueda por texto (nombre y dirección) en la columna de *Sucursales Disponibles* y en la de *Sucursales Asignadas*, con botón de limpieza inmediata (`×`) y contadores de cantidad.
  - **Exclusión de Administradores:** Recordatorio informativo de que los usuarios con rol `ADMIN` acceden a todas las sucursales por defecto.

