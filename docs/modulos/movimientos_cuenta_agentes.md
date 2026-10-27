# Módulo: Movimientos de Cuenta Agentes (Operaciones Cuentas/Agente)

**Estado:** Fase 1, 2 y 3 Completadas (BD, SPs, Servicios Frontend y UI Completa) | Listo para Fase 4 (Pruebas E2E)  
**Ruta Frontend:** `/caja/operaciones-agente`  
**Vistas y Componentes Implementados:**  
- [`src/views/agentes/OperacionesAgentes.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/OperacionesAgentes.jsx) (Viewer principal con doble saldo en tiempo real y gestión de turnos)
- [`src/views/agentes/componentes/PanelOperacionesAgente.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/componentes/PanelOperacionesAgente.jsx) (Sidebar Offcanvas dividido en selector de agentes y formulario de movimientos)
- [`src/views/agentes/componentes/TablaSeleccionAgente.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/componentes/TablaSeleccionAgente.jsx) (Tabla compacta con buscador y estado de turno)
- [`src/views/agentes/componentes/FormularioMovimientoAgente.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/componentes/FormularioMovimientoAgente.jsx) (Formulario con cálculo reactivo de doble impacto Cuenta/Efectivo)
- [`src/views/agentes/componentes/TablaMovimientosAgente.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/componentes/TablaMovimientosAgente.jsx) (Tabla de transacciones históricas con impacto simultáneo)
- [`src/views/agentes/componentes/ModalAperturarTurnoAgente.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/componentes/ModalAperturarTurnoAgente.jsx) (Apertura de turno de agente con sugerencias automáticas)
- [`src/views/agentes/componentes/ModalCerrarTurnoAgente.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/componentes/ModalCerrarTurnoAgente.jsx) (Cierre y arqueo con cálculo de diferencias esperado vs contado)
- [`src/views/agentes/componentes/ModalAnularMovimientoAgente.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/componentes/ModalAnularMovimientoAgente.jsx) (Anulación supervisada con reversión atómica de saldos)
- [`src/views/agentes/componentes/TicketMovimientoAgente.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/componentes/TicketMovimientoAgente.jsx) (Comprobante térmico de 80mm imprimible)
**Servicio Principal:** [`src/services/agenteBancarioService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/agenteBancarioService.js)  
**Script SQL de Fase 1:** [`src/database/sp_operaciones_cuentas_agente.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/sp_operaciones_cuentas_agente.sql)  
**Esquema Maestro:** [`src/database/schema_remesas.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/schema_remesas.sql)  
**Tablas BD Involucradas:** `agentes_bancarios`, `asignacion_agentes_sucursales`, `turnos_agente`, `transacciones_agente`, `tipos_transaccion`

---

## 1. Propósito y Alcance

Permitir a los operadores y administradores de una sucursal registrar y consultar los movimientos transaccionales realizados a través de las cuentas de agentes corresponsales bancarios (BCP, BBVA, Interbank, Cajas Municipales, etc.) asignados a dicha sucursal, manteniendo la trazabilidad del saldo en tiempo real, histórico de operaciones y su impacto financiero.

---

## 2. Componentes de la Interfaz (UI/UX) Previstos

Siguiendo el patrón funcional implementado en `OperacionesCuentas.jsx` y adaptado al requerimiento:

1. **Viewer Principal (Pantalla Base):**
   - **Encabezado:** Título del módulo, selector de fecha para auditoría de movimientos del día o históricos, y botón destacado: **"Seleccionar Agente"** / **"Cambiar / Operar Agente"** (que despliega el panel lateral Offcanvas).
   - **Ficha Resumen del Agente Activo:** Muestra Banco (con badge), Nombre del Agente, Número de Cuenta, Sucursal asignada y **Saldo Disponible Actual (S/.)**.
   - **Tabla de Movimientos:** Grilla con los movimientos de la cuenta del agente seleccionada (Fecha/Hora, Tipo de Transacción, Naturaleza, Nro. Operación, Ingreso, Egreso, Saldo Resultante, Observación, Registrado por, Acciones como anular o imprimir comprobante).

2. **Panel Lateral (Sidebar / Offcanvas Dividido en 2 Secciones):**
   - **Parte 1 (Selector de Cuentas de Agente):**
     - Pequeña tabla con las cuentas de agentes activas asignadas a la sucursal: `nombre_agente`, `banco`, `nro_cuenta`, `saldo_actual`.
     - Buscador propio en tiempo real para filtrar agentes.
     - Selección de la cuenta activa mediante doble clic o botón de acción.
   - **Parte 2 (Formulario de Registro de Movimiento):**
     - Select genérico (`SelectGenerico`) con los tipos de transacción filtrados por `modo_cuenta = 'AGENTE'` (o `'AMBOS'`).
     - Campo de Monto en Soles (`S/.`).
     - Campo de Observaciones.
     - Botón de confirmación / guardado del movimiento.

---

## 3. Estado de la Base de Datos Actual (Hallazgos Técnicos)

Al revisar el esquema de base de datos actual (`schema_remesas.sql` y `funciones_remesas.sql`):
1. **Tabla `agentes_bancarios`:** Contiene `id_agente`, `nombre_agente`, `id_empresa`, `id_banco`, `numero_cuenta`, `activo`. **No posee actualmente la columna `saldo_actual`**.
2. **Tabla `asignacion_agentes_sucursales`:** Vincula `id_agente` con `id_sucursal`.
3. **Tabla `turnos_agente`:** Diseñada originalmente para aperturas y cierres de turno de agente (`saldo_inicial`, `saldo_final`, `estado: ABIERTA/CERRADA`).
4. **Tabla `transacciones_agente`:** Actualmente tiene `id_turno_agente bigint references turnos_agente`.
5. **Tipos de Transacción:** El enum `modo_cuenta_bancaria` contempla `'AGENTE'`, `'EMPRESA'` y `'AMBOS'`.

---

## 4. Registro de Decisiones de Negocio y Reglas Acordadas

- **RN-MCA-01 (Modelo de Turno de Agente Obligatorio con Doble Saldo: Cuenta y Efectivo):**
  - Cada agente bancario opera bajo un **Turno Activo** (`turnos_agente` con `estado = 'ABIERTA'`).
  - **Apertura Integrada:** Si el agente seleccionado no tiene turno abierto en el día/sucursal, la vista bloquea el formulario de movimiento y despliega un botón/modal para **"Aperturar Turno"**:
    - Solicita: `saldo_cuenta_inicial` y `saldo_efectivo_inicial`.
    - Sugiere automáticamente los saldos finales del último turno cerrado para agilizar el inicio.
  - **Cierre Integrado:** En la ficha superior del agente activo se dispone del botón **"Cerrar Turno de Agente"**:
    - Despliega un modal de arqueo final donde el operador digita `saldo_cuenta_final` (del reporte de corte del POS) y `saldo_efectivo_final` (conteo de billetes/monedas en gaveta).
    - El sistema muestra el saldo esperado vs. contado y calcula diferencias (faltante/sobrante) antes de cerrar el turno (`estado = 'CERRADA'`).
  - Para registrar una transacción en el módulo, el agente seleccionado **debe tener un turno abierto**.

- **RN-MCA-02 (Doble Impacto Transaccional y Fondo de Efectivo Propio por Agente):**
  - **Fondo de Efectivo Independiente:** Cada agente bancario cuenta con su propio fondo de efectivo físico asignado a su turno (`saldo_efectivo_inicial`), el cual se controla y arquea de forma autónoma dentro de `turnos_agente`, sin mezclarse ni descontarse automáticamente de la caja física general de la sucursal.
  - **Doble Impacto Transaccional Automático:**
    - **Depósitos y Pagos de Servicios:** El cliente entrega efectivo físico al operador (`+ Efectivo en Gaveta`) y el POS del banco debita de la cuenta del agente (`- Saldo en Cuenta`).
    - **Retiros de Clientes:** El banco abona a la cuenta del agente (`+ Saldo en Cuenta`) y el operador entrega efectivo físico de su gaveta (`- Efectivo en Gaveta`).
    - **Ajustes y Comisiones:** Si la operación no es de contraparte (ej. comisiones bancarias, ITF, ajustes de saldo), el impacto se aplica únicamente al saldo especificado en la columna `impacto_saldo` de `tipos_transaccion` (`CUENTA` o `EFECTIVO`).
  - La sumatoria `(saldo_cuenta + saldo_efectivo)` representa el **patrimonio total asignado al agente**, el cual se mantiene constante en operaciones de ventanilla de clientes.

- **RN-MCA-03 (Filtrado por Sucursal Activa y Roles):**
  - El selector lateral (sidebar / offcanvas) lista **únicamente los agentes bancarios asignados activamente a la sucursal de la sesión** del usuario (`asignacion_agentes_sucursales` con `estado = 'ACTIVO'` para `id_sucursal = sesion.id_sucursal`).
  - El operador o cajero regular no puede visualizar ni operar agentes bancarios de otras sedes.
  - Los roles `ADMIN` y `SUPERVISOR` operan bajo la sucursal activa que hayan elegido en el selector global del sistema, manteniendo la coherencia del contexto operativo.

- **RN-MCA-04 (Campos del Formulario, Validación Anti-Duplicados y Ticket Térmico):**
  - **Campos obligatorios:** Tipo de transacción (filtrado por `modo_cuenta = 'AGENTE'` o `'AMBOS'`) y Monto numérico mayor a cero en Soles (`S/.`).
  - **Previsualización del impacto:** El formulario muestra dinámicamente cómo se afectarán la Cuenta y el Efectivo según el tipo de transacción elegido.
  - **Campos opcionales:**
    - `nro_operacion`: Número de voucher o transacción bancaria. Si se proporciona, el sistema valida que no exista duplicado activo para la misma cuenta de agente. Si no se proporciona (ej. para ajustes contables), se permite registrar en blanco o `NULL`.
    - `observacion`: Detalle descriptivo adicional de la operación.
  - **Ticket térmico opcional:** Al confirmar la transacción exitosa, se ofrece un modal con la constancia térmica (imprimible) para archivo o entrega al cliente.

- **RN-MCA-05 (Permisividad de Sobregiro con Advertencia):**
  - Las cuentas de agentes permiten saldo negativo reflejando líneas de crédito bancarias o desfaces temporales de recarga sin paralizar la operación en ventanilla.
  - Si un movimiento requiere una salida que supere el `saldo_cuenta` o el `saldo_efectivo` disponible, la interfaz alerta al cajero con un modal de advertencia indicando los saldos resultantes y solicitando confirmación explícita para continuar.

- **RN-MCA-06 (Anulación Restringida, Inmutabilidad y Reversión de Saldo):**
  - **Inmutabilidad estricta (NO DELETE):** Queda prohibido el borrado físico de transacciones.
  - **Permisos de anulación:** Únicamente usuarios con rol `ADMIN` o `SUPERVISOR` están autorizados para anular movimientos de cuentas de agentes.
  - **Bloqueo estricto en turnos cerrados:** Solo se pueden anular transacciones cuyo turno continúe en estado `'ABIERTA'`. Si el turno ya fue cerrado (`'CERRADA'`), la anulación queda bloqueada para preservar la integridad del arqueo final realizado; cualquier rectificación deberá registrarse como un movimiento de ajuste en el turno abierto actual.
  - **Motivo de anulación obligatorio:** Se requiere ingresar un motivo de anulación detallado para auditoría.
  - **Reversión automática de saldo:** El SP de anulación revierte el impacto en el `saldo_cuenta_actual` y `saldo_efectivo_actual` del turno del agente y de `agentes_bancarios` (deshaciendo exactamente los montos ingresados o salidos) y cambia el estado a `'ANULADO'`.
  - **Auditoría completa:** Se actualizan los campos `updated_by` y `updated_at`, preservando la trazabilidad de la operación original.

- **RN-MCA-07 (Consulta de Historial y Permisos por Fecha):**
  - El cajero u operador regular únicamente visualiza en el visor principal los movimientos del día actual (`limaHoy`).
  - Los roles `ADMIN` y `SUPERVISOR` tienen habilitado el control selector de fecha (`input[type="date"]`) para auditar movimientos históricos de cualquier día pasado.

- **RN-MCA-08 (Rebalanceo Interno de Liquidez entre Cuenta y Gaveta):**
  - Ante desbalances de liquidez en ventanilla (ej. falta de billetes por exceso de retiros o agotamiento de saldo virtual por exceso de depósitos), se admiten tipos de transacción de **Rebalanceo Interno**:
    - **Recarga de Saldo Cuenta con Efectivo del Agente:** Reduce `saldo_efectivo_actual` (`- Efectivo`) e incrementa `saldo_cuenta_actual` (`+ Cuenta`).
    - **Retiro de Saldo Cuenta hacia Gaveta:** Reduce `saldo_cuenta_actual` (`- Cuenta`) e incrementa `saldo_efectivo_actual` (`+ Efectivo`).
  - Ambas operaciones preservan constante el patrimonio total del agente `(saldo_cuenta + saldo_efectivo)` y no involucran a clientes terceros.

- **RN-MCA-09 (Turno Compartido de Sucursal y Auditoría por Operación):**
  - El turno de un agente bancario pertenece a la **Sucursal**.
  - Una vez abierto el turno por un empleado, cualquier cajero u operador asignado a esa sucursal puede registrar operaciones sobre el agente sin necesidad de cerrar y reabrir.
  - La trazabilidad de quién ejecutó cada transacción se preserva estrictamente a través de la columna `created_by` en `transacciones_agente`.
  - El arqueo y cierre diario puede ser efectuado por el cajero de turno al culminar la jornada de atención.

---

## 5. Actores y Matriz de Permisos

| Rol | Ver Agentes de Sucursal | Aperturar Turno | Registrar Movimiento | Cerrar Turno | Consultar Historial Pasado | Anular Movimiento |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Cajero / Operador** | ✅ (Solo de su sucursal activa) | ✅ | ✅ | ✅ | ❌ (Solo día de hoy) | ❌ |
| **Supervisor** | ✅ (De su sucursal activa) | ✅ | ✅ | ✅ | ✅ (Cualquier fecha) | ✅ (Con motivo obligatorio) |
| **Administrador** | ✅ (Global o sucursal activa) | ✅ | ✅ | ✅ | ✅ (Cualquier fecha) | ✅ (Con motivo obligatorio) |

---

## 6. Flujo de Trabajo (Workflow Paso a Paso)

```mermaid
sequenceDiagram
    autonumber
    actor Cajero as Cajero / Operador
    participant UI as OperacionesAgentes (Viewer)
    participant Offcanvas as Panel Lateral (2 Partes)
    participant ModalApertura as Modal Apertura Turno
    participant ModalCierre as Modal Cierre / Arqueo
    participant Service as agenteBancarioService
    participant BD as Supabase (PostgreSQL)

    Cajero->>UI: Accede a "Operaciones Cuentas/Agente"
    UI->>Service: listarAgentesPorSucursal(token)
    Service->>BD: sp_listar_agentes_sucursal_turno(p_token)
    BD-->>UI: Cuentas de agente con estado de turno y saldos (Cuenta + Efectivo)
    
    Cajero->>UI: Clic en "Seleccionar Agente" (Offcanvas)
    Cajero->>Offcanvas: Selecciona un Agente (doble clic)
    
    alt Agente NO tiene turno abierto
        UI-->>Cajero: Alerta / Botón destacado: "Aperturar Turno de Agente"
        Cajero->>ModalApertura: Digita saldo_cuenta_inicial y saldo_efectivo_inicial
        ModalApertura->>Service: aperturarTurnoAgente(token, id_agente, saldos)
        Service->>BD: sp_aperturar_turno_agente(...)
        BD-->>UI: Turno abierto exitosamente
    end

    UI->>Service: listarMovimientosTurnoAgente(token, id_turno)
    Service->>BD: sp_listar_movimientos_turno_agente(...)
    BD-->>UI: Lista de movimientos del turno activo

    Cajero->>Offcanvas: Completa Formulario de Movimiento (Tipo, Monto S/., Nro. Operación, Obs)
    Offcanvas->>Service: registrarMovimientoAgente(token, datos)
    Service->>BD: sp_registrar_movimiento_agente(...)
    BD-->>UI: Transacción registrada, saldos actualizados
    UI-->>Cajero: Ofrece Ticket Térmico de Constancia (Opcional)

    opt Cierre de Jornada
        Cajero->>UI: Clic en "Cerrar Turno de Agente"
        UI->>ModalCierre: Solicita saldo_cuenta_final y saldo_efectivo_final
        ModalCierre-->>Cajero: Muestra comparación esperado vs. contado y descuadre
        Cajero->>ModalCierre: Confirma Cierre
        ModalCierre->>Service: cerrarTurnoAgente(...)
        Service->>BD: sp_cerrar_turno_agente(...)
        BD-->>UI: Turno cerrado
    end
```

---

## 7. Plan de Cambios Técnicos (Frontend, Backend y BD)

### 7.1. Base de Datos (PostgreSQL / Supabase)
1. **Modificaciones en `turnos_agente` (DDL):**
   - Renombrar `saldo_inicial` a `saldo_cuenta_inicial numeric(12,2) not null default 0`.
   - Renombrar `saldo_final` a `saldo_cuenta_final numeric(12,2)`.
   - Agregar columna `saldo_efectivo_inicial numeric(12,2) not null default 0`.
   - Agregar columna `saldo_efectivo_final numeric(12,2)`.
   - Agregar columnas de saldos en tiempo real del turno:
     - `saldo_cuenta_actual numeric(12,2) not null default 0`
     - `saldo_efectivo_actual numeric(12,2) not null default 0`
2. **Alter Table `agentes_bancarios`:**
   - Columna: `saldo_cuenta_actual numeric(12,2) not null default 0` (saldo bancario virtual en tiempo real).
   - Columna: `saldo_efectivo_actual numeric(12,2) not null default 0` (fondo de efectivo físico en gaveta en tiempo real).
3. **Modificaciones en `transacciones_agente`:**
   - Asegurar columnas para doble impacto:
     - `monto_cuenta_ing numeric(12,2)`
     - `monto_cuenta_sal numeric(12,2)`
     - `monto_efectivo_ing numeric(12,2)`
     - `monto_efectivo_sal numeric(12,2)`
     - `id_agente bigint references agentes_bancarios(id_agente)`
     - `id_turno_agente bigint not null references turnos_agente(id_turno_agente)`
4. **Procedimientos Almacenados (SPs / RPCs):**
   - `sp_listar_agentes_sucursal_turno(p_token)`: Lista agentes asignados a la sucursal indicando si tienen turno abierto, `id_turno_agente`, `saldo_cuenta_actual` y `saldo_efectivo_actual`.
   - `sp_aperturar_turno_agente(p_token, p_id_agente, p_saldo_cuenta_inicial, p_saldo_efectivo_inicial)`: Valida que no tenga turno abierto, registra apertura e inicializa saldos.
   - `sp_cerrar_turno_agente(p_token, p_id_turno_agente, p_saldo_cuenta_final, p_saldo_efectivo_final, p_observaciones)`: Realiza el arqueo y cierra el turno.
   - `sp_listar_tipos_transaccion_agente(p_token)`: Lista tipos de transacción con `modo_cuenta IN ('AGENTE', 'AMBOS')`.
   - `sp_registrar_movimiento_agente(p_token, p_id_agente, p_id_tipo_transaccion, p_monto, p_nro_operacion, p_observacion)`: Asienta el movimiento con doble impacto en cuenta y efectivo del turno.
   - `sp_listar_movimientos_agente(p_token, p_id_agente, p_fecha, p_id_turno)`: Retorna historial detallado.
   - `sp_anular_movimiento_agente(p_token, p_id_transaccion_agente, p_motivo)`: Reversión atómica de saldos (cuenta y efectivo) por Supervisor/Admin.

### 7.2. Servicios Frontend (`src/services/agenteBancarioService.js`)
- Añadir métodos:
  - `listarAgentesPorSucursalTurno(token)`
  - `aperturarTurnoAgente(token, datos)`
  - `cerrarTurnoAgente(token, datos)`
  - `listarTiposTransaccionAgente(token)`
  - `listarMovimientosAgente(token, idAgente, fecha, idTurno)`
  - `registrarMovimientoAgente(token, datos)`
  - `anularMovimientoAgente(token, idTransaccionAgente, motivo)`

### 7.3. Interfaz de Usuario (UI) en `src/views/agentes/`
- Componentes funcionales:
  - [`OperacionesAgentes.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/OperacionesAgentes.jsx): Vista principal (Header con badges de doble saldo, botón aperturar/cerrar turno, selector de fecha, botón seleccionar agente).
  - `componentes/PanelOperacionesAgente.jsx`: Offcanvas dividido en:
    - **Parte 1:** Tabla compacta de agentes de sucursal con buscador, indicando estado de turno y saldos.
    - **Parte 2:** Formulario de movimiento con preview de afectación (Cuenta vs. Efectivo), monto, voucher y observaciones.
  - `componentes/ModalAperturarTurnoAgente.jsx`: Modal de apertura con sugerencia de últimos saldos.
  - `componentes/ModalCerrarTurnoAgente.jsx`: Modal de arqueo final con cálculo de descuadres.
  - `componentes/TablaMovimientosAgente.jsx`: Grilla con doble columna de impacto (Cuenta / Efectivo).
  - `componentes/ModalAnularMovimientoAgente.jsx`: Modal de captura de motivo de anulación para Supervisor/Admin.
  - `componentes/TicketMovimientoAgente.jsx`: Constancia térmica imprimible.

---

## 8. Estandarización UI y Soporte de Modo Oscuro (2026-10-27 07:22:00-05:00)

Se completó la refactorización integral del módulo para soporte nativo de modo oscuro (dark mode) y estandarización con los componentes genéricos del proyecto:

1. **CardGenerico ([`CardGenerico.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/CardGenerico.jsx)):**
   - Implementado en el contenedor principal de [`OperacionesAgentes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/OperacionesAgentes.jsx).
   - Reemplazo de bloques de saldo en la Ficha Resumen (Cuenta POS, Efectivo Gaveta, Liquidez Total) por tarjetas `CardGenerico`.
   - Reemplazo de tarjetas de estado en [`FormularioMovimientoAgente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/componentes/FormularioMovimientoAgente.jsx) (bloque de turno cerrado, ficha de agente y preview de impacto proyectado).
   - Eliminación de clases fijas `bg-white`, `bg-light` y `text-dark` sustituyéndolas por clases contextuales y semánticas (`bg-body-secondary`, `text-body`).

2. **DataTableGenerico ([`DataTableGenerico.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/DataTableGenerico.jsx)):**
   - Migración completa de [`TablaMovimientosAgente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/componentes/TablaMovimientosAgente.jsx).
   - Detección automática del tema (`theme={isDark ? 'dark' : 'default'}`) y eliminación de `CTableHead color="light"`.
   - Incorporación de buscador reactivo en vivo (`buscador={true}`) filtrando en todos los campos (número de operación, tipo, observación, usuario).
   - Paginación dinámica estándar (15 por página) y opción de exportación a CSV (`exportar={true}`).
   - Formato visual de impactos (`+` verde / `-` rojo) y estado tachado para movimientos anulados.

3. **SelectGenerico ([`SelectGenerico.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/SelectGenerico.jsx)):**
   - Incorporado en la cabecera principal de [`OperacionesAgentes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/OperacionesAgentes.jsx) para conmutación inmediata de agentes asignados sin necesidad de abrir el Offcanvas.
   - Opciones con formato `[BANCO] Nombre - Cuenta [Saldo Total]`.
   - Soporte dinámico multi-divisa (`PEN` / `USD`).


