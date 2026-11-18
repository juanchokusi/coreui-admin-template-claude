# Módulo: Torre de Control y Supervisión Operativa de Cajas (MOD-21)

**Fecha de Creación / Actualización:** 2026-11-04 16:30:00-05:00  
**Estado:** Operativo (Fases 1 a 4 Completadas - Corrección RPC y Token aplicada)  
**Ruta Frontend:** `/admin/torre-control`, `/caja/torre-control`  
**Vistas y Componentes:**  
- [`TorreControlCajas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/torreControl/TorreControlCajas.jsx) (Consola principal con KPIs, pestañas conmutables y visor de traslados)
- [`TarjetasKpiTorreControl.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/torreControl/TarjetasKpiTorreControl.jsx) (Cards de Efectivo Global, Cajas en Servicio, Alertas de Techo y Cajas Huérfanas)
- [`ModalEditarLimiteGaveta.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/torreControl/ModalEditarLimiteGaveta.jsx) (Ajuste ágil del límite de efectivo en gaveta por sucursal)
- [`ModalCierreForzoso.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/torreControl/ModalCierreForzoso.jsx) (Cierre administrativo dual: Contable de Emergencia vs Conteo Físico por Supervisor)
- [`OffcanvasDetalleCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/torreControl/OffcanvasDetalleCaja.jsx) (Panel lateral con desglose financiero, ocupación y voucher de sustento)  
**Servicio Principal:** [`src/services/cajaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/cajaService.js)  
**Tablas BD:** `sucursales`, `cajas`, `movimientos_caja`, `remesas`, `arqueo_caja`, `detalle_arqueo`, `vouchers`, `auditoria_sesiones`  
**Archivo SQL Modular:** [`crud_caja.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/crud_caja.sql)

---

## 1. Propósito y Alcance

Dotar al Administrador y Supervisores de una **consola operativa centralizada** que supervise en tiempo real todas las ventanillas de la red de sucursales, advierta sobreacumulación de efectivo en gavetas mediante semáforos porcentuales, supervise los traslados de efectivo del día y resuelva contingencias operativas mediante el **Cierre Forzoso Administrativo** de cajas huérfanas de días previos.

---

## 2. Reglas de Negocio Implementadas

- **RN-TOR-01 (Semáforo de Techo de Gaveta):**  
  Cada sucursal posee un `limite_efectivo_gaveta` (por defecto S/ 5,000.00). El semáforo visual de ocupación se clasifica en:
  - 🟢 **Normal:** Saldo estimado < 70% del límite.
  - 🟡 **Alerta Preventiva:** Saldo estimado entre 70% y 99% del límite.
  - 🔴 **Excedido (Crítico):** Saldo estimado $\ge$ 100% del límite (alerta roja para evacuación de fondos hacia banco o traslado a sede deficitaria).
- **RN-TOR-02 (Cierre Forzoso por Supervisión):**  
  El Administrador o Supervisor puede forzar el cierre de cualquier caja abierta de fechas anteriores (`es_huerfana = true`), registrando obligatoriamente motivo justificativo y trazabilidad inmutable.
- **RN-TOR-03 (Modalidad Dual de Cierre Forzoso):**
  - *Modo 1 (Cierre Contable de Emergencia):* Se iguala el monto físico al saldo teórico del sistema (diferencia S/ 0.00), insertando en `arqueo_caja` con tipo `'CIERRE_FORZOSO_SISTEMA'`.
  - *Modo 2 (Conteo Físico en Sede):* Desglose de billetes y monedas encontrados en la gaveta por el supervisor, registrando sobrante o faltante formal a nombre del cajero ausente con tipo `'CIERRE_FORZOSO_FISICO'`.
- **RN-TOR-04 (Desbloqueo Inmediato de Sucursal):**  
  Al cerrar la caja huérfana, la sucursal queda libre de inmediato para que el nuevo personal de hoy pueda abrir su turno en ventanilla sin restricciones.
- **RN-TOR-05 (Unidivisa Estricta en Soles):**  
  Todos los techos, saldos estimados, arqueos y traslados de efectivo de la Torre de Control operan invariablemente en Soles (PEN).

---

## 3. Procedimientos Almacenados en PostgreSQL

### 3.1. DDL y Enums
```sql
ALTER TABLE sucursales ADD COLUMN IF NOT EXISTS limite_efectivo_gaveta NUMERIC(12,2) DEFAULT 5000.00;
COMMENT ON COLUMN sucursales.limite_efectivo_gaveta IS 'Techo máximo de efectivo permitido en gaveta antes de generar alerta en Torre de Control (RN-TOR-01)';

ALTER TYPE tipo_arqueo ADD VALUE IF NOT EXISTS 'CIERRE_FORZOSO_SISTEMA';
ALTER TYPE tipo_arqueo ADD VALUE IF NOT EXISTS 'CIERRE_FORZOSO_FISICO';
```

### 3.2. Funciones RPC
1. `sp_obtener_torre_control_cajas(p_token UUID)`:
   - Valida rol (`ADMIN` / `SUPERVISOR`) y empresa del token.
   - Computa KPIs de efectivo global en red, conteo de cajas abiertas, cerradas, huérfanas y en alerta roja.
   - Retorna array de sucursales con su estado operativo (`ABIERTA`, `CERRADA`, `HUERFANA`, `SIN_APERTURA`), saldo estimado en gaveta, porcentaje de ocupación y semáforo.
   - Retorna los últimos traslados de efectivo del día.
2. `sp_actualizar_limite_gaveta_sucursal(p_token UUID, p_id_sucursal BIGINT, p_nuevo_limite NUMERIC)`:
   - Actualiza `sucursales.limite_efectivo_gaveta` con validación multi-tenant.
3. `sp_cerrar_caja_forzoso(p_token UUID, p_id_caja BIGINT, p_tipo_cierre VARCHAR, p_monto_fisico NUMERIC, p_detalles JSONB, p_motivo TEXT, p_voucher_url TEXT)`:
   - Procesa el arqueo según modalidad elegida, actualiza `cajas.estado = 'CERRADA'`, expira PINs asociados y asienta auditoría inmutable en `auditoria_sesiones`.

---

## 4. Pruebas Realizadas y Verificación

1. **Compilación Limpia:** `npm run build` ejecutado exitosamente con 0 errores (4.81s), generando el bundle optimizado `TorreControlCajas-BZ6FRSh3.js` (32.68 kB).
2. **Estandarización CoreUI:** Uso exclusivo de componentes nativos (`CardGenerico`, `DataTableGenerico`, `CModal`, `COffcanvas`, `CAlert`), eliminando cualquier confirm/alert nativo del navegador.
3. **Manejo Monetario:** Aplicación estricta de `formatMoneySoles` y máscara ATM con 2 decimales exactos.
4. **Corrección de Integración RPC / Sesión (2026-11-04 16:30):**
   - Resolución de obtención de token: migración a `useSession()` y fallback a `session_token`.
   - Normalización de consultas a catálogo: `conceptos.nombre` (en lugar de `descripcion`), JOIN explícito a tabla `bancos` para cuentas bancarias (`bancos.abreviatura`), y desacoplamiento seguro de `fn_validar_token` contra `empleados.id_empresa`.

