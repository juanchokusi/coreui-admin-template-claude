# Módulo: Gerencial y Flujo de Caja Efectivo Real (MOD-24)

**Última actualización:** 2026-11-06 17:39:00-05:00  
**Ruta Frontend:** `/gerencial`  
**Vista Principal:** [`src/views/gerencial/ModuloGerencial.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/gerencial/ModuloGerencial.jsx)  
**Servicio:** [`src/services/gerencialService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/gerencialService.js)  
**Componentes Pestañas:**
- [`src/views/gerencial/BarraContextoGerencial.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/gerencial/BarraContextoGerencial.jsx)
- [`src/views/gerencial/TabFlujoCajaReal.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/gerencial/TabFlujoCajaReal.jsx)
- [`src/views/gerencial/TabIngresosSucursal.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/gerencial/TabIngresosSucursal.jsx)
- [`src/views/gerencial/TabGastosSucursal.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/gerencial/TabGastosSucursal.jsx)
- [`src/views/gerencial/TabMovimientosAgentes.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/gerencial/TabMovimientosAgentes.jsx)
- [`src/views/gerencial/TabMovimientosAsociados.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/gerencial/TabMovimientosAsociados.jsx)
- [`src/views/gerencial/ModalConfigurarMetasAgente.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/gerencial/ModalConfigurarMetasAgente.jsx)  
**Procedimientos SQL:** `sp_reporte_gerencial_flujo_caja_real`, `sp_reporte_gerencial_ingresos_sucursal`, `sp_reporte_gerencial_gastos_sucursal`, `sp_reporte_gerencial_movimientos_agentes`, `sp_reporte_gerencial_movimientos_asociados`, `sp_guardar_meta_agente`, `sp_listar_metas_agente`  
**Archivo SQL:** [`src/database/crud_gerencial.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/crud_gerencial.sql)  
**Tablas BD Involucradas:** `cajas`, `movimientos_caja`, `conceptos`, `remesas`, `remesas_fracciones`, `sucursales`, `agentes_bancarios`, `turnos_agente`, `transacciones_agente`, `cuentas_empresa`, `transacciones_cuenta_empresa`, `metas_agente`

---

## 1. Propósito y Alcance

Proporcionar a la Dirección General y Alta Gerencia (`ADMIN`) un panel integral de inteligencia financiera y toma de decisiones operativas. El módulo centraliza y consolida los movimientos de ingresos, egresos y flujos de efectivo físico por sucursal, el saldo neto disponible libre de compromisos inmediatos (remesas pendientes de pago), la rentabilidad operativa neta (`Ingreso Pasivo`) y el seguimiento de metas de corresponsales y asociados.

---

## 2. Reglas de Negocio Específicas

### RN-GER-01: Exclusividad de Acceso Administrativo
- El acceso al Módulo Gerencial y la ejecución de los procedimientos almacenados analíticos es exclusivo para usuarios con rol **`ADMIN`**.
- Los empleados regulares u operadores que intenten acceder son bloqueados a nivel de interfaz con alerta de seguridad CoreUI y rechazados en base de datos mediante validación del token de sesión (`fn_validar_token`).

### RN-GER-02: Consolidación Estricta en Soles (PEN)
- La totalidad de cifras monetarias mostradas en los reportes gerenciales se presentan expresadas en **Soles (PEN)** con 2 decimales exactos (`RN-FIN-01`).
- Operaciones pactadas en Dólares (USD) son convertidas al tipo de cambio pactado o diario de la transacción.

### RN-GER-03: Mapeo de Ingresos por Sucursal
- Los ingresos de caja física de cada sucursal y jornada se estructuran en:
  - **`Saldo_Inicial`**: Saldo de apertura en efectivo físico de la caja de la sucursal.
  - **`Importe`**: Capital total captado por remesas emitidas en ventanilla (`monto`).
  - **`Cargo`**: Otros gastos cobrados a clientes en remesas emitidas (`otros_gastos`).
  - **`Comision`**: Comisiones cobradas a clientes en remesas emitidas (`comision`).
  - **Movimientos de Caja (`INGRESO`):** Clasificados según catálogo de conceptos:
    - `Ajustes`: Conceptos vinculados a ajustes de ingreso (`AJUSTE INGRESO...`).
    - `Recargas`: Comisiones por recargas (`COMISION RECARGAS...`).
    - `Retiro Agte-Asoc`: Comisiones por retiro de cuenta (`COMISION-RET CTA` o transacciones ligadas a asociados/agentes).
    - `Traslado Efe Agte>>Sucu`: Efectivo transferido desde gaveta de agente hacia caja física.
    - `Traslado Efe Sucu>>Sucu`: Efectivo recibido desde otra sucursal.
    - `Transf_Recibidas`: Ingresos por transferencias recibidas.
    - `Otros_Ing`: Otros conceptos varios de ingreso.
  - **`Total_Ingreso`**: Sumatoria de todos los flujos de entrada de la jornada (`Importe + Cargo + Comision + Movimientos Ingreso`).

### RN-GER-04: Mapeo de Gastos y Salidas por Sucursal
- Los egresos de cada sucursal se clasifican en:
  - **`Pendientes`**: Pasivo exigible en ventanilla correspondiente a las remesas activas recepcionadas que aún no han sido cobradas por beneficiarios en esa sucursal al corte de la fecha.
  - **`Entregas`**: Efectivo liquidado y pagado a beneficiarios por remesas en ventanilla (`PAGO DE GIRO`).
  - **Gastos Operativos y Conceptos de Salida (`EGRESO`):**
    - `Alimentacion`: Concepto `ALIMENTOS`.
    - `Utiles_Mante`: Conceptos `UTILES DE OFICINA Y LIMPIEZA` y `GASTOS DE MANTENIMIENTO`.
    - `Impuestos`: Concepto `IMPUESTOS-SUNAT`.
    - `Transporte`: Concepto `PAGO DE TRANSPORTE`.
    - `Letras_Bancos`: Concepto `PAGO DE PRESTAMOS Y LETRAS BANCOS`.
    - `Alquiler`: Concepto `ALQUILER`.
    - `Servicios`: Concepto `PAGO DE SERVICIOS (ESPECIFICAR)`.
    - `Viaticos`: Concepto `VIAJES (VIATICOS-SUSTENTAR EN DATOS)`.
    - `Imprevistos`: Concepto `IMPREVISTOS Y OTROS (ESPECIFICAR)`.
    - `Honors`: Concepto `HONORARIOS (DIA-MES)`.
    - `Comision_Giros`: Concepto `COMISION BANCO-GIROS`.
    - `Comision_Retiro`: Egresos por comisiones de retiro.
    - `Giro_Bancos`: Egresos por giros bancarios.
    - `Tras_Cta_Agte`: Traslados de caja hacia cuentas de agente o asociados.
    - `Tras_Efec_Sucu`: Efectivo enviado a otra sucursal.
    - `Tras_Efec_Agte`: Efectivo asignado a gaveta de agente.
    - `Otros`: Egresos misceláneos.
  - **`Total_Gastos`**: Sumatoria de todas las salidas en efectivo registradas en la caja física.

### RN-GER-05: Flujo de Caja Efectivo Real y Ecuaciones Financieras
- El consolidado gerencial aplica las siguientes identidades contables:
  1. $$\text{Saldo Total} = \text{Saldo Inicial} + \text{Ingresos} - \text{Egresos}$$
  2. $$\text{Efectivo Neto} = \text{Saldo Total} - \text{Pendientes}$$
     *(Muestra la liquidez líquida real de gaveta descontando el dinero comprometido para pago inmediato de giros).*
  3. $$\text{Gastos Netos} = \text{Total Gastos} - (\text{Entregas de Remesas} + \text{Traslados Internos})$$
     *(Aisla el costo operativo puro de la sede, excluyendo movimientos de intermediación de fondos).*
  4. $$\text{UtilidadxSucursal} = \text{Comisiones Remesas Ganadas} + \text{Utilidad Agentes Sede} + \text{Utilidad Cuentas Asociadas}$$
  5. $$\text{Ingreso Pasivo} = \text{UtilidadxSucursal} - \text{Gastos Netos}$$
     *(Margen neto de contribución generado por la sucursal en el período).*

### RN-GER-06: Metas y Rendimiento de Agentes Corresponsales (Bloque 2)
- Cada corresponsal bancario posee una **Meta mensual** en número de operaciones (`nro_movs`), configurada en la tabla `metas_agente`.
- **`Acumulado`**: Sumatoria de transacciones ejecutadas en el mes hasta la fecha de corte.
- **`Diferencia`**: $$\text{Diferencia} = \text{Acumulado} - \text{Meta}$$
  - Un valor positivo indica sobrecumplimiento; un valor negativo refleja brecha pendiente.
- **`Utilidad_Agente`**:
  $$\text{Utilidad Agente} = \text{Comision Atencion} - \text{Comision ITF} - \text{Otros Gastos} - \text{Gastos Agente}$$

### RN-GER-07: Movimientos de Cuentas Asociadas (Bloque 2)
- Registra transacciones bancarias corporativas operadas por usuarios.
- `Comision_Telegiro`: Costo financiero cobrado por la entidad bancaria (ingresado por el operador o registrado en transacción).
- **`Utilidad Asociados`**:
  $$\text{Utilidad} = \text{Comisiones de Servicio Cobradas} - \text{Comision ITF} - \text{Comision Telegiro} - \text{Otros Gastos} - \text{Gastos}$$

---

## 3. Estructura de Navegación del Módulo

La vista principal [`ModuloGerencial.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/gerencial/ModuloGerencial.jsx) incorpora una **Barra de Contexto Gerencial** superior con:
- **Rango de Fechas:** Selector desde/hasta con botones rápidos: "Hoy", "Esta Semana", "Este Mes", "Mes Anterior".
- **Filtro de Sucursal:** Selector con opción `0 = "Todas las Sucursales"` o sede específica.
- **Botón de Búsqueda:** Carga asíncrona reactiva.
- **Botón Exportar:** Descarga tabular a Excel / CSV con formato BOM UTF-8 (`\uFEFF`).

Y 5 pestañas de navegación:
1. **Flujo de Caja Efectivo Real** (Resumen ejecutivo consolidado y 8 KPIs).
2. **Ingresos por Sucursal** (Matriz detallada de 14 columnas y 4 KPIs).
3. **Gastos por Sucursal** (Matriz clasificada de 21 columnas y 4 KPIs).
4. **Movimientos de Agentes** (Rendimiento vs metas mensuales, comisiones de atención, ITF, gastos y utilidad con botón de configuración de metas).
5. **Movimientos Asociados** (Cuentas empresa, cantidad de giros, comisión telegiro, ITF, gastos y utilidad neta).

---

## 4. Plan de Implementación Incremental

- [x] **Fase 1:** Especificación Funcional y Aprobación de Reglas de Negocio (2026-11-06 12:00:00).
- [x] **Fase 2 (Bloque 1):** Backend PostgreSQL (`crud_gerencial.sql`) para Ingresos, Gastos y Flujo de Caja Efectivo Real (2026-11-06 14:30:00).
- [x] **Fase 3 (Bloque 1):** Servicio Frontend (`gerencialService.js`) y Consola UI con las pestañas de Flujo de Caja, Ingresos y Gastos (2026-11-06 15:30:00).
- [x] **Fase 4 (Bloque 2):** Tabla `metas_agente`, SPs `sp_guardar_meta_agente`, `sp_listar_metas_agente`, `sp_reporte_gerencial_movimientos_agentes`, `sp_reporte_gerencial_movimientos_asociados`, componentes UI `TabMovimientosAgentes`, `TabMovimientosAsociados` y `ModalConfigurarMetasAgente` (2026-11-06 17:15:00).
- [x] **Fase 5 (Refactorizaciones de Metas):** Modal Configuración de Metas con `DataTableGenerico`, buscador reactivo, paginación, input desacoplado con refs y detección de cambios (dirty check) para invocar `sp_guardar_meta_agente` únicamente sobre filas modificadas (2026-11-06 17:40:00).
- [x] **Fase 6:** Compilación general Vite (`npm run build` sin errores, 0 fallos) y verificación integral (2026-11-06 18:12:00).
