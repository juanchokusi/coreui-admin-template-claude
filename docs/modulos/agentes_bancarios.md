# Módulo: Agencia Multibancaria (Agentes Corresponsales)

**Estado:** Parcial (Administración 100% | Operaciones en ventanilla pendiente)  
**Rutas Frontend:** `/agentes-bancarios`, `/asignaciones`, `/caja/operaciones-agente`  
**Vistas:** [`AgentesBancariosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/AgentesBancariosAdmin.jsx), [`AsignacionesAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/AsignacionesAdmin.jsx), [`Blank.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/pages/blank/Blank.jsx)  
**Servicio Principal:** [`src/services/agenteBancarioService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/agenteBancarioService.js)  
**Tablas BD:** `agentes_bancarios`, `turnos_agente`, `transacciones_agente`, `asignacion_agentes_sucursales`

---

## 1. Propósito y Alcance

Permitir a las sucursales operar como puntos de atención corresponsal de múltiples entidades bancarias (BCP, BBVA, Interbank, Cajas Municipales, etc.), manteniendo el control de los saldos iniciales y finales de cada agente, así como el registro de depósitos, retiros y pagos de servicios.

---

## 2. Estructura de Datos y Modelo de Turnos

A nivel de base de datos (`schema_remesas.sql`), el módulo está concebido con el siguiente modelo:

1. **Catálogo Maestro (`agentes_bancarios`):** Nombre del agente, entidad bancaria asociada (`id_banco`), empresa propietaria y número de terminal/cuenta.
2. **Asignación a Sucursales (`asignacion_agentes_sucursales`):** Permite reasignar terminales POS o agentes a diferentes sucursales físicas según la demanda operativa.
3. **Control por Turnos (`turnos_agente`):** Cada operador debe aperturar el turno del agente bancario con un `saldo_inicial` (con arrastre automático del saldo final previo) y cerrarlo con el `saldo_final` al culminar su jornada.
4. **Transacciones de Agente (`transacciones_agente`):** Registra cada movimiento (depósito, retiro, recaudación) clasificándolo por su tipo (`id_tipo_transaccion`) y desnormalizando la columna `naturaleza` (`INGRESO` o `EGRESO`) para acelerar balances contables.

---

## 3. Estado Actual de Implementación

- [x] CRUD de Agentes Bancarios en el panel de administración (`AgentesBancariosAdmin.jsx`).
- [x] Procedimientos de base de datos para listar y guardar agentes (`sp_listar_agentes_bancarios`, `sp_guardar_agente_bancario`).
- [x] Asignación de agentes a sucursales en `AsignacionesAdmin.jsx`.
- [ ] **Pendiente:** Construir la interfaz de ventanilla para el Cajero (`/caja/operaciones-agente`) que permita:
  - Aperturar turno del agente con confirmación de saldo.
  - Registrar operaciones de terceros (depósito, retiro, pago de servicios).
  - Efectuar traslados de saldo entre agentes o hacia la caja física.
  - Cierre y arqueo del turno del agente.
