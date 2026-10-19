# Módulo: Gestión de Clientes (Remitentes y Beneficiarios)

**Estado:** Operativo  
**Ruta Frontend:** `/clientes/gestion`  
**Vistas y Componentes:** [`AdminClientes.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/clientes/AdminClientes.jsx), [`SidebarCliente.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/clientes/componentes/SidebarCliente.jsx), [`ModalCreacionRapidaClientes.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/clientes/componentes/ModalCreacionRapidaClientes.jsx), [`BuscadorCliente.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/BuscadorCliente.jsx)  
**Servicio Principal:** [`src/services/clientesService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/clientesService.js)  
**Tablas BD:** `clientes`, `cuentas_cliente`, `billeteras_digitales` (en `schema_remesas.sql`)

---

## 1. Propósito y Alcance

Administración de los clientes externos del negocio (tanto remitentes como beneficiarios de remesas), permitiendo su búsqueda ultrarrápida en ventanilla, registro ágil sin salir del flujo de envío y la gestión de sus canales de cobro (cuentas bancarias y billeteras digitales como Yape, Plin o SIP).

---

## 2. Funcionalidades Implementadas

### 2.1. Búsqueda y Selección en Tiempo Real
- Búsqueda por documento (DNI, CE, RUC, Pasaporte) o por nombres y apellidos.
- Autocompletado inmediato de datos al seleccionar un cliente en el panel de remesas.

### 2.2. Modal de Creación Rápida
- Diseñado para ventanilla con alta afluencia: permite crear al remitente o beneficiario en un solo paso sin abandonar el formulario de remesa.
- Validaciones en tiempo real con expresiones regulares (`src/utils/validaciones.js`):
  - Longitud y dígitos de DNI (`isValidDNI`, `isPartialDNI`).
  - Formato RUC, CE y Pasaporte.
  - Formato de teléfono celular (9 dígitos).
- Posibilidad de añadir en el mismo acto cuentas bancarias y números de billetera digital vinculados.

### 2.3. Panel Lateral Completo (`SidebarCliente.jsx`)
- Desplegable tipo `COffcanvas` para edición profunda del cliente:
  - Soporte para Persona Natural o Persona Jurídica (Razón Social y Nombre Comercial).
  - Gestión dinámica de lista de cuentas bancarias (Banco, número de cuenta, tipo de cuenta).
  - Gestión dinámica de billeteras digitales (Proveedor: Yape, Plin, SIP).

---

## 3. Procedimientos Almacenados en PostgreSQL

- `sp_guardar_cliente_completo`: Inserción o actualización atómica de cabecera de cliente, cuentas bancarias y billeteras digitales dentro de una misma transacción.
- `fn_crear_cliente_rapido`: Función RPC optimizada para altas en ventanilla rápida con campos mínimos obligatorios.

---

## 4. Reglas de Negocio

1. **Unicidad de Documento:** No pueden coexistir dos clientes con el mismo tipo y número de documento.
2. **Multi-canal:** Un cliente puede tener múltiples cuentas bancarias en diferentes bancos y múltiples billeteras digitales registradas a distintos números celulares.
3. **Desacoplamiento:** Los clientes no requieren credenciales ni tienen acceso al sistema interno; son entidades netamente transaccionales.
