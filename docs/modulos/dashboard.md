# Módulo: Dashboard Operativo y Analítico

**Última actualización:** 2026-10-30 07:07:47-05:00  
**Estado:** En análisis funcional (Fases D0 en curso — Handoff listo para continuar en PC de trabajo)  
**Código de Módulo:** `MOD-20`  
**Ruta Frontend:** `/dashboard`  
**Vistas y Componentes:** 
- [`Dashboard.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/dashboard/Dashboard.jsx)
- [`MainChart.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/dashboard/MainChart.jsx)  
**Servicio Principal (Planificado):** `src/services/dashboardService.js`  
**Archivo SQL Modular (Planificado):** `src/database/crud_dashboard.sql`

---

> **📌 Nota de Reanudación (Handoff para PC de Trabajo — 2026-10-30 07:07:47-05:00):**
> - **Ya confirmado:** `RN-DSH-01` (Alcance por rol y filtro de sucursal), `RN-DSH-02` (Retiro de `PanelAperturaDiferida.jsx` y reemplazo por monitor en vivo) y `RN-DSH-03` (4 Tarjetas KPI superiores con multi-divisa `PEN`/`USD` y privacidad por rol).
> - **Punto exacto donde quedamos:** Pendiente de tu confirmación final sobre el **Paso 3 (`RN-DSH-04`: Gráfico Principal `MainChart` y pie por canal)** y el **Paso 4 (`RN-DSH-05`: Tablas operativas inferiores y Alertas)** detallados en la Sección 3 de este documento.
> - **Cómo retomar en la PC del trabajo:** Indica al agente: *"Continuemos con el análisis y plan del módulo Dashboard desde `docs/modulos/dashboard.md` (Paso 3)"*.

---

## 1. Propósito y Alcance

Centralizar en tiempo real el pulso operativo y financiero de la empresa y sus sucursales, proporcionando indicadores clave (KPIs), estado vivo de cajas físicas y agentes corresponsales, evolución de flujos transaccionales y alertas de atención inmediata adaptadas al rol del usuario autenticado.

---

## 2. Reglas de Negocio Confirmadas (`RN-DSH-01` a `RN-DSH-03`)

### RN-DSH-01: Alcance de Visibilidad por Rol y Filtro de Sucursal (Confirmado: 2026-10-30 06:30:07-05:00)
- **Aislamiento Multi-Tenant Estricto:** Toda consulta del Dashboard filtra obligatoriamente por la empresa de la sesión (`id_empresa` obtenido desde `fn_validar_token(p_token)`), respetando `RN-LOG-02`.
- **Roles `ADMIN` y `SUPERVISOR`:** Cuentan con visión consolidada de todas las sucursales activas de su empresa y disponen de un selector superior (`SelectGenerico`) para conmutar entre **"Todas las Sucursales (Consolidado Empresa)"** o una **Sucursal Específica** (iniciando por defecto en la sucursal activa de sesión o vista global).
- **Rol `EMPLEADO` (Cajero / Operador):** Su alcance está restringido estrictamente a su **sucursal activa de sesión (`id_sucursal`)** y a las operaciones de su turno, sin posibilidad de consultar métricas de otras sedes.

### RN-DSH-02: Retiro de `PanelAperturaDiferida.jsx` y Reemplazo por Estado Operativo en Vivo (Confirmado: 2026-10-30 06:30:07-05:00)
- **Eliminación de Componente Obsoleto:** Se retira definitivamente [`PanelAperturaDiferida.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/dashboard/PanelAperturaDiferida.jsx) del Dashboard, dado que las Cuentas Corporativas operan 24/7 sin apertura manual (`RN-AIS-02`) y los Agentes Bancarios gestionan su apertura de doble saldo (`saldo_cuenta` + `saldo_efectivo`) desde su propia consola (`RN-AIS-05`).
- **Reemplazo por Monitor en Vivo de Cajas y Agentes:** En su lugar, el Dashboard incorpora un panel de estado operativo en tiempo real que muestra qué cajas diarias y qué agentes bancarios de la sucursal (o empresa) se encuentran en estado `ABIERTA`, `CERRADA` o `SIN TURNO`, con accesos directos a sus módulos correspondientes.

### RN-DSH-03: Estructura de las 4 Tarjetas KPI Superiores, Multi-Divisa y Privacidad por Rol (Confirmado: 2026-10-30 06:55:29-05:00)
Las 4 tarjetas superiores del Dashboard preservan exactitud monetaria a 2 decimales (`RN-FIN-01`), separación estricta por moneda (`PEN` / `USD` según `RN-FIN-02`) y aislamiento de cuentas corporativas (`RN-AIS-03`):
1. **Tarjeta 1 — Efectivo en Caja(s) Activa(s) (`PEN`):**
   - Calcula el **Saldo Físico Estimado en Ventanilla** del día (`saldo_inicial_efectivo + ingresos_movimientos + remesas_recibidas - egresos_movimientos`) e informa la cantidad de cajas abiertas hoy.
   - Para `EMPLEADO`: refleja exclusivamente su caja activa del día en su sucursal.
   - Para `ADMIN` / `SUPERVISOR`: refleja la sumatoria de cajas activas del día (de la sucursal seleccionada o de toda la empresa).
2. **Tarjeta 2 — Flujo de Remesas del Día (Enviadas vs. Entregadas):**
   - Muestra la cantidad y el monto total de remesas **Enviadas/Recibidas hoy** (`fecha_creacion::date = CURRENT_DATE`) frente a las **Entregadas/Pagadas hoy** (`fecha_entrega::date = CURRENT_DATE`), excluyendo estado `ANULADA`, con importes desglosados en **Soles (`S/`)** y **Dólares (`USD`)**.
3. **Tarjeta 3 — Liquidez en Agentes Bancarios (`PEN` y `USD`):**
   - Muestra el consolidado de **Saldo en Cuenta (POS)** + **Saldo en Efectivo (Gaveta)** de los agentes corresponsales activos en el alcance actual (sucursal activa o consolidado empresa), separado por divisa.
4. **Tarjeta 4 — Indicador Diferenciado según Rol (`RN-AIS-03`):**
   - **`ADMIN` y `SUPERVISOR`:** Visualizan el **Saldo Total en Cuentas Corporativas (`cuentas_empresa`)** junto con las **Comisiones Generadas del Día** (`SUM(comision)` de remesas registradas hoy no anuladas), ambos desglosados en `S/` y `USD`.
   - **`EMPLEADO` (Cajero):** Visualiza únicamente el saldo de las **Cuentas Corporativas que tiene asignadas activamente** (`asignacion_cuenta_empleado`) y el contador de **Remesas Pendientes de Entrega** en su sucursal, manteniendo ocultos los saldos bancarios globales de la empresa.

---

## 3. Reglas Propuestas Pendientes de Confirmación (Para retomar en PC de trabajo)

### Paso 3 (Propuesto) — `RN-DSH-04`: Gráfico Principal (`MainChart.jsx`), Filtros de Período y Pie por Canal
1. **Series del Gráfico Principal (`MainChart`):**
   - **Serie 1 (Info/Azul):** Monto de **Remesas Enviadas (Recibidas en ventanilla)** (`monto + comision + otros_gastos`).
   - **Serie 2 (Success/Verde):** Monto de **Remesas Entregadas (Pagadas al beneficiario)** (`monto`).
   - **Serie 3 (Primary/Violeta):** Volumen transaccionado en **Operaciones de Agentes Bancarios**.
2. **Filtros del Gráfico:**
   - **Período:** `7 Días` (por defecto, agrupado por día), `Mes Actual` (por día del mes) y `Año Actual` (por mes).
   - **Moneda del Eje:** Conmutador `PEN (S/)` | `USD ($)` para no mezclar divisas en la misma escala (`RN-FIN-02`).
3. **Pie del Gráfico (`CCardFooter`):**
   - Barras de distribución de Remesas del período según **Canal de Liquidación/Estado**:
     - `% y Monto Pagado en Efectivo (Ventanilla)`
     - `% y Monto Pagado Desde Asociado (Cuentas Empresa)`
     - `% y Monto Pagado Desde Agente Bancario`
     - `% y Cantidad de Remesas Pendientes de Cobro`

### Paso 4 (Propuesto) — `RN-DSH-05`: Monitor Operativo Inferior, Bandeja de Pendientes y Alertas
1. **Columna Izquierda — Monitor en Vivo de Cajas y Agentes (`RN-DSH-02`):**
   - **Pestaña / Bloque Cajas Diarias:** Lista las cajas del día según el alcance del rol (`Cajero`, `Sucursal`, `Hora Apertura`, `Saldo Estimado`, `Estado: ABIERTA / CERRADA_HOY / PENDIENTE_CIERRE`) con botón directo a `/caja/cajas` o `/caja/apertura`.
   - **Pestaña / Bloque Agentes Bancarios:** Lista los agentes activos asignados (`LogoEntidad + Banco`, `Agente`, `Saldo Cuenta POS`, `Saldo Efectivo Gaveta`, `Estado Turno: ABIERTA / SIN_TURNO`) con acceso directo a `/cuentas/operaciones-agente`.
2. **Columna Derecha — Bandeja Rápida de Remesas Pendientes de Entrega en la Sede:**
   - Últimas remesas en estado `REGISTRADA` o `COBRADA_PARCIALMENTE` con destino a la sucursal activa (o empresa), mostrando `Código`, `Beneficiario`, `Sucursal Origen`, `Modo Entrega`, `Monto` y botón rápido **"Ir a Entregar"** (`/remesas/entrega`).
3. **Banner de Alertas Operativas Inteligentes:**
   - Alerta si la sucursal activa aún no ha abierto caja hoy (`SIN_CAJA_HOY`) o ya cerró (`CERRADA_HOY`), recordando el bloqueo de remesas (`RN-CAJ-09`).
   - Alerta si existen cajas huérfanas de días previos (`PENDIENTE_CIERRE`, `RN-CAJ-05`).
   - Alerta de sobregiro si algún agente bancario o cuenta empresa tiene saldo negativo (`< 0.00`).

---

## 4. Plan de Trabajo Incremental para Implementación (Fases D1 a D5)

Una vez confirmados los Pasos 3 y 4 en la PC de trabajo, ejecutaremos el desarrollo en este orden:

### Fase D1 — Base de Datos (`src/database/crud_dashboard.sql`)
- [ ] **`sp_obtener_kpis_dashboard(p_token UUID, p_id_sucursal BIGINT DEFAULT NULL)`:**
  - Valida sesión y rol vía `fn_validar_token(p_token)`.
  - Si `rol = 'EMPLEADO'`, fuerza `v_sucursal := sesion.id_sucursal`.
  - Retorna en un único JSON tipado a 2 decimales (`numeric(12,2)`) los datos de las 4 tarjetas KPI (`RN-DSH-03`) y las alertas operativas activas (`RN-DSH-05`).
- [ ] **`sp_obtener_grafico_dashboard(p_token UUID, p_periodo VARCHAR, p_moneda VARCHAR, p_id_sucursal BIGINT DEFAULT NULL)`:**
  - Genera las series temporales (`7D`, `MES`, `ANIO`) para Remesas Enviadas, Remesas Pagadas y Operaciones de Agente en la moneda seleccionada (`PEN` o `USD`), más el resumen porcentual por canal de pago para el pie del gráfico (`RN-DSH-04`).
- [ ] **`sp_obtener_monitor_operativo_dashboard(p_token UUID, p_id_sucursal BIGINT DEFAULT NULL)`:**
  - Retorna el estado en vivo de Cajas del día, Agentes Corresponsales con sus saldos de Cuenta/Efectivo y el top de Remesas Pendientes de cobro (`RN-DSH-02`, `RN-DSH-05`).

### Fase D2 — Capa de Servicios (`src/services/dashboardService.js`)
- [ ] Crear `dashboardService.js` encapsulando las 3 llamadas RPC (`obtenerKpisDashboard`, `obtenerGraficoDashboard`, `obtenerMonitorOperativoDashboard`) con manejo de errores y coerción numérica segura.

### Fase D3 — Componentes de Interfaz y Refactorización (`src/views/dashboard/`)
- [ ] Eliminar [`PanelAperturaDiferida.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/dashboard/PanelAperturaDiferida.jsx) y remover las importaciones/datos de demostración de CoreUI en [`Dashboard.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/dashboard/Dashboard.jsx).
- [ ] Construir barra superior de contexto con:
  - Indicador de Empresa/Sucursal activa, estado de caja del turno y botón de refresco en vivo.
  - Selector de Sucursal (`SelectGenerico`) visible únicamente para `ADMIN` y `SUPERVISOR` (`RN-DSH-01`).
- [ ] Crear subcomponente `TarjetasKpiDashboard.jsx` con `CardGenerico` (100% compatible con Modo Claro y Modo Oscuro) implementando las 4 tarjetas de `RN-DSH-03`.
- [ ] Refactorizar [`MainChart.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/dashboard/MainChart.jsx) para recibir series dinámicas, conmutador `7 Días / Mes / Año` y conmutador `PEN / USD` (`RN-DSH-04`).
- [ ] Crear subcomponente `MonitorOperativoDashboard.jsx` con `DataTableGenerico` y `LogoEntidad` para el estado en vivo de Cajas, Agentes y Remesas Pendientes (`RN-DSH-02`, `RN-DSH-05`).

### Fase D4 — Pruebas y Cierre Documental
- [ ] Verificar build (`vite build`) y probar vistas con roles `ADMIN`, `SUPERVISOR` y `EMPLEADO` en tema claro y oscuro.
- [ ] Actualizar [`docs/modulos/dashboard.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/modulos/dashboard.md), [`docs/MODULOS.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/MODULOS.md), [`docs/REGLAS_NEGOCIO.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/REGLAS_NEGOCIO.md) y [`docs/ESTADO_PROYECTO.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/ESTADO_PROYECTO.md).
