# Módulo: Consola Maestra de Remesas, Liquidez y Búsqueda Histórica

**ID Módulo:** `MOD-05`  
**Estado:** Operativo (Fases 1 a 4 Implementadas y Compiladas — 2026-11-04 17:55:00-05:00)  
**Rutas Frontend:** `/remesas/historial` (Búsqueda e Historial Operativo), `/admin/control-remesas` (Consola de Supervisión)  
**Vistas y Subcomponentes:**  
- Contenedor Principal: [`HistorialRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/HistorialRemesas.jsx)
- Pestaña 1: [`TabRemesasHoySucursales.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/control/TabRemesasHoySucursales.jsx)
- Pestaña 2: [`TabRemesasPendientesCobertura.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/control/TabRemesasPendientesCobertura.jsx)
- Pestaña 3: [`TabMatrizRutasRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/control/TabMatrizRutasRemesas.jsx)
- Pestaña 4: [`TabBusquedaHistorialRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/control/TabBusquedaHistorialRemesas.jsx)  
**Servicio Principal:** [`src/services/remesasService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/remesasService.js)  
**Tablas BD:** `remesas`, `remesas_fracciones`, `cajas`, `sucursales`, `clientes`, `vouchers`, `comprobantes`  
**Archivo SQL:** [`src/database/crud_remesas.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/crud_remesas.sql)

---

## 1. Propósito y Alcance

Proveer una consola integral de control y trazabilidad para que la Administración y los supervisores monitoreen el flujo de remesas en dos dimensiones críticas:
1. **Control de Liquidez y Compromisos en Vivo:** Monitorear el volumen captado hoy por sucursal origen, contrastar las remesas pendientes por liquidar contra el saldo en efectivo de la caja abierta de cada sucursal (semáforo de liquidez para prevenir quiebres de efectivo), y visualizar la matriz de rutas inter-sucursales para balanceo de fondos.
2. **Motor de Búsqueda Histórica y Auditoría (MOD-05):** Ofrecer un buscador avanzado multicriterio con soporte de caducidad automática a 30 días (`VENCIDA`), potestad exclusiva de reactivación administrativa auditada, desglose interactivo de fracciones (`FilaExpandibleGenerica`), vouchers y comprobantes, y exportación a archivos Excel/CSV con codificación BOM UTF-8.

---

## 2. Arquitectura de Navegación por Pestañas

```mermaid
flowchart TD
    Consola["Consola Maestra de Remesas y Liquidez (HistorialRemesas.jsx)"]
    
    Tab1["Pestaña 1: 📥 Captación de Hoy (Origen)"]
    Tab2["Pestaña 2: 📤 Pendientes y Semáforo de Cobertura (Destino)"]
    Tab3["Pestaña 3: 🔄 Matriz de Rutas y Compensación"]
    Tab4["Pestaña 4: 🔍 Búsqueda Histórica Avanzada (MOD-05)"]

    Consola --> Tab1
    Consola --> Tab2
    Consola --> Tab3
    Consola --> Tab4

    Tab1 --> M1["Resumen por sede origen: montos PEN/USD, comisiones ganadas y medio (efectivo/banco)"]
    Tab2 --> M2["Saldo residual real vs Saldo en efectivo de caja abierta (🟢/🟡/🔴) + Aging"]
    Tab3 --> M3["Matriz cruzada Origen vs Destino para compensación física de fondos"]
    Tab4 --> M4["Filtros multicriterio + FilaExpandible + Modal Reactivación + Exportación UTF-8"]
```

---

## 3. Especificación Detallada de las Pestañas

### 3.1. Pestaña 1: Captación de Hoy por Sucursal Origen (`TabRemesasHoySucursales.jsx`)
- **Objetivo:** Mostrar al Administrador el desempeño de recaudación de la jornada agrupado por cada sucursal de origen.
- **Métricas por Sucursal:**
  - Cantidad total de remesas emitidas hoy.
  - Monto total recaudado (expresado en Soles).
  - Total comisiones ganadas por la sede.
  - Otros gastos recaudados (cargos de terceros).
  - Desglose por medio de cobro: Efectivo en caja vs. Depósito/Transferencia Bancaria o Billetera.
- **Componentes:** Tarjetas métricas (`CardGenerico`) y tabla interactiva (`DataTableGenerico`) con totales consolidados al pie.

### 3.2. Pestaña 2: Pendientes de Entrega y Semáforo de Cobertura (`TabRemesasPendientesCobertura.jsx`)
- **Objetivo:** Prevenir el desabastecimiento de efectivo en ventanilla monitoreando los giros pendientes por cobrar.
- **Regla de Cobertura en Vivo:**
  - Para cada sucursal de destino previsto, calcula el **Saldo Residual Real Pendiente** (monto original menos fracciones ya pagadas).
  - Obtiene el `saldo_efectivo` actual de la **caja abierta hoy** en dicha sucursal.
  - **Semáforo de Liquidez:**
    - 🟢 **Verde (Cubierto):** `Saldo Caja >= 120% del Pasivo Pendiente`.
    - 🟡 **Amarillo (Ajustado):** `100% <= Saldo Caja < 120% del Pasivo Pendiente`.
    - 🔴 **Rojo (Déficit / Riesgo de Quiebre):** `Saldo Caja < Pasivo Pendiente`. Genera alerta destacada que sugiere autorizar un *Traslado de Efectivo* hacia esa sucursal.
- **Clasificación por Envejecimiento (Aging):**
  - Giros emitidos hoy.
  - Giros con 1 a 3 días.
  - Giros rezagados con más de 3 días sin cobrar.

### 3.3. Pestaña 3: Matriz de Rutas y Compensación Inter-Sedes (`TabMatrizRutasRemesas.jsx`)
- **Objetivo:** Tabla de doble entrada (Filas: Sucursal Origen, Columnas: Sucursal Destino Previsto).
- **Utilidad Operativa:** Permite identificar rápidamente los corredores de mayor flujo de dinero entre ciudades o sedes, facilitando la toma de decisiones para envíos de remesas de efectivo o transferencias de compensación bancaria entre cajas.

### 3.4. Pestaña 4: Búsqueda Histórica Avanzada y Auditoría (`TabBusquedaHistorialRemesas.jsx`)
- **Filtros Dinámicos Combinables:**
  - Código único de remesa.
  - DNI / RUC y Nombres del Remitente o Beneficiario (búsqueda parcial insensible a mayúsculas).
  - Rango de Fechas con selectores rápidos (`Hoy`, `Ayer`, `Últimos 7 días`, `Este Mes`, `Rango Personalizado`).
  - Estado: Todos, `REGISTRADA`, `COBRADA_PARCIALMENTE`, `COBRADA`, `ANULADA`, `VENCIDA`.
  - Medio de Entrega / Billetera Digital: Efectivo, Yape, Plin, Cuenta Asociado, Agente.
  - Sucursal Origen y Sucursal Entrega.
  - Rango de Montos (Mínimo — Máximo).
- **Detalle Desplegable (`FilaExpandibleGenerica`):**
  - Desglose de fracciones pagadas (fecha, cajero, caja y medio).
  - Vouchers bancarios adjuntos (con visor modal).
  - Comprobantes de pago electrónicos vinculados.
- **Acciones Administrativas:**
  - **Reactivar Remesa Vencida:** Modal interactivo con justificación obligatoria que revierte el estado de `VENCIDA` a `REGISTRADA` y audita al administrador.
  - **Exportar a Excel / CSV:** Descarga del set de datos filtrados con codificación UTF-8 con BOM (`\uFEFF`).

---

## 4. Reglas de Negocio Específicas Aplicables

- **RN-REM-06 (Cobro Multisede):** Red abierta; el cliente puede cobrar en cualquier sucursal activa.
- **RN-REM-07 (Caducidad a 30 Días y Reactivación):** Paso automático a `VENCIDA` cumplidos 30 días desde emisión; bloqueo en ventanilla y reactivación exclusiva de rol `ADMIN`/`SUPERVISOR`.
- **RN-REM-08 (Desembolso 100% en Soles):** Todo pago al cliente se liquida en Soles (PEN) al tipo de cambio pactado. El semáforo de liquidez contrasta exclusivamente contra el saldo en efectivo en Soles.
- **RN-REM-09 (Búsqueda Multicriterio y Exportación):** Filtros avanzados dinámicos y descarga compatible con Excel.

---

## 5. Procedimientos Almacenados en PostgreSQL (`crud_remesas.sql`)

1. `sp_marcar_remesas_vencidas_30dias(p_id_empresa)`
2. `sp_reactivar_remesa_vencida(p_token, p_id_remesa, p_motivo)`
3. `sp_obtener_remesas_hoy_por_sucursal(p_token)`
4. `sp_obtener_remesas_pendientes_cobertura(p_token)`
5. `sp_obtener_matriz_rutas_remesas(p_token, p_fecha_inicio, p_fecha_fin)`
6. `sp_buscar_remesas_avanzado(p_token, p_filtros JSONB)`:
   - Alineación de esquema (2026-11-04 18:09): `clientes.telefono_fijo` y `billeteras_digitales.numero_telefono` integrados vía `COALESCE` para remitente y beneficiario.
   - Alineación de subquery comprobantes: `comp.correlativo`, `comp.monto_total` y `LEFT JOIN tipo_comprobante tc` para el nombre fiscal.
   - Alineación de vouchers: `v.imagen_url` y `v.nro_cuenta`.
   - Corrección de renderizado en frontend (2026-11-04 18:25):
     - Soporte en `remesasService.js` con `safeJsonParse` para respuestas serializadas de Supabase RPC.
     - Estandarización de columnas de `DataTableGenerico` a `{ name, selector, sortable, cell }` y normalización resiliente en el componente base.


