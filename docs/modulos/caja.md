# Módulo: Control de Caja Diaria, Arqueos y Cierre de Turno

**Última actualización:** 2026-10-28 21:41:00-05:00  
**Estado:** Operativo (Apertura Única por Día, Movimientos, Remesas Recibidas en Paralelo, Arqueo Ciego, Voucher de Cierre, Consulta Histórica por Fecha, Resumen Mensual en COffcanvas y Bloqueo de Remesas por Caja Cerrada/Sin Apertura)  
**Ruta Frontend:** `/caja/apertura`, `/caja/cajas`  
**Vistas y Componentes:** 
- [`AperturaCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx)
- [`GestionCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx)
- [`ModalCierreCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/ModalCierreCaja.jsx)
- [`PanelMovimientosCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/PanelMovimientosCaja.jsx) (Offcanvas lateral estandarizado con `CardGenerico` y `SelectGenerico`)
- [`PanelHistorialCajasMes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/PanelHistorialCajasMes.jsx) (Offcanvas de resumen mensual de cajas del día 01 al último día del mes con miniatura de voucher)  
**Servicio Principal:** [`src/services/cajaService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/cajaService.js)  
**Tablas BD:** `cajas`, `movimientos_caja`, `arqueo_caja`, `detalle_arqueo`, `conceptos`, `vouchers`  
**Archivo SQL Modular:** [`crud_caja.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_caja.sql)

---

## 1. Propósito y Alcance

Garantizar la custodia, registro, inmutabilidad y cuadre del dinero en efectivo que maneja cada cajero en ventanilla en una sucursal, abarcando:
1. El arqueo físico obligatorio de apertura por denominaciones con control de arrastre del saldo anterior.
2. El registro diario de ingresos y egresos de efectivo vinculados a conceptos o remesas.
3. El Arqueo Ciego al finalizar la jornada.
4. El cierre de turno con sellado de saldos, caducidad de autorizaciones temporales y detección preventiva de cajas huérfanas de días anteriores.

---

## 2. Apertura de Caja y Arqueo por Denominaciones

Para iniciar operaciones en ventanilla, el cajero debe completar el arqueo físico desglosando las cantidades por cada denominación de moneda nacional:

| Tipo | Denominaciones Aceptadas | Centavos Enteros (Precisión) |
| :--- | :--- | :--- |
| **Billetes** | S/ 200, S/ 100, S/ 50, S/ 20, S/ 10 | 20000, 10000, 5000, 2000, 1000 |
| **Monedas** | S/ 5.00, S/ 2.00, S/ 1.00, S/ 0.50, S/ 0.20, S/ 0.10 | 500, 200, 100, 50, 20, 10 |

### 2.1. Dinámica de Arqueo y Control de Descuadre
- **Cálculo Derivado en Centavos:** El totalizador de dinero se calcula en tiempo real en la interfaz utilizando multiplicación de enteros en centavos para eliminar cualquier imprecisión de punto flotante de JavaScript (`RN-FIN-01`).
- **Arrastre de Saldo:** La aplicación consulta mediante `cajaService.obtenerUltimoSaldoCaja(token)` el `saldo_final_efectivo` de la última caja cerrada del cajero en la sucursal para contrastarlo contra el arqueo físico actual.
- **Autorización por Descuadre en Apertura:** Si la diferencia (`totalArqueo - saldoAnterior`) es distinta de cero (`0.00`), el procedimiento `sp_aperturar_caja` exige un PIN o código de autorización de supervisor (`p_codigo_supervisor`) validado mediante el sistema de autorizaciones (`fn_validar_y_consumir_pin`). Si no coincide, la apertura se revierte.

---

## 3. Movimientos Diarios de Caja (`movimientos_caja`)

Durante el turno, el cajero registra transacciones manuales complementarias a las remesas:
- **Naturaleza:** `INGRESO` o `EGRESO`.
- **Conceptos Catalogados:** Cargas operativas asociadas a la tabla `conceptos` (refrigerios, útiles, pago de servicios locales, etc.).
- **Aislamiento de Saldos:** Solo impacta efectivo físico (`medio = 'EFECTIVO'`). No se mezclan transacciones de cuentas bancarias corporativas (`RN-AIS-01`).
- **Anulaciones con Auditoría:** Toda anulación se ejecuta mediante `sp_anular_movimiento_caja`, requiriendo opcionalmente el motivo (`p_motivo`), el cual se anexa a la descripción del registro para trazabilidad inmutable.

### 3.1. Panel Lateral de Registro (`PanelMovimientosCaja.jsx`) y Modo Oscuro
- **Componentes Estandarizados:** Implementación de [`CardGenerico.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/CardGenerico.jsx) y [`SelectGenerico.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/SelectGenerico.jsx).
- **Adaptabilidad en Modo Oscuro (`dark mode`):** Los contenedores condicionales para "Traslado entre Sucursales" y "Traslado a Agente Bancario" reemplazan los `div` con clases fijas `bg-light` y `text-dark` por `CardGenerico`. Esto elimina parches blancos y contrastes forzados, adoptando fondos y tipografías dinámicas que respetan el tema activo del sistema.
- **Selects Dinámicos:** Utilización de `SelectGenerico` en los selectores de Concepto, Sucursales y Agentes con renderizado optimizado mediante portales fijos (`menuPosition="fixed"`).

---

## 4. Arqueo Ciego y Cierre de Turno (`sp_cerrar_caja`)

El cierre de jornada se implementa a través del componente interactivo [`ModalCierreCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/ModalCierreCaja.jsx):

### 4.1. Principio de Arqueo Ciego
- El formulario solicita el recuento físico de cada denominación de billetes y monedas **sin mostrar el saldo teórico que calcula el sistema**.
- Evita que el cajero manipule o fuerce el conteo físico para hacerlo coincidir artificialmente con el sistema.

### 4.2. Reglas de Cierre y Diferencias Acordadas
- **Sin Bloqueo por Descuadre:** No se exige PIN de supervisor para el cierre con descuadre. Se permite registrar el cierre con diferencias para auditoría posterior.
- **Cálculo del Sistema:** 
  $$\text{Saldo Sistema} = \text{Saldo Inicial} + \sum \text{Ingresos Activos} - \sum \text{Egresos Activos}$$
  $$\text{Diferencia} = \text{Monto Físico Contado} - \text{Saldo Sistema}$$
- **Clasificación del Resultado:**
  - $\text{Diferencia} = 0.00$: **CUADRADO** (`Caja Cuadrada Perfectamente`).
  - $\text{Diferencia} > 0.00$: **SOBRANTE** (`Sobrante en Caja`).
  - $\text{Diferencia} < 0.00$: **FALTANTE** (`Faltante en Caja`).
- **Cabecera y Detalle de Arqueo:** Inserta en `arqueo_caja` con `tipo = 'CIERRE_TURNO'`, moneda `'PEN'`, observaciones del cajero, y las denominaciones en `detalle_arqueo`.
- **Sellado de Caja:** Sella `saldo_final_efectivo = p_monto_fisico_contado`, `fecha_cierre = now()`, y actualiza a `estado = 'CERRADA'`.
- **Caducidad de PINs:** Invoca `sp_expirar_pins_turno` para expirar cualquier código PIN temporal activo del turno.

---

## 5. Control de Cajas Huérfanas de Días Anteriores y Bloqueo Dedicado (`PENDIENTE_CIERRE`)

- Cuando un usuario cuenta con una caja abierta en una fecha anterior (`fecha_apertura::date < CURRENT_DATE`):
  1. `fn_verificar_estado_caja` retorna `estado_caja = 'PENDIENTE_CIERRE'`.
  2. **Bloqueo Exclusivo y Completo del Módulo Caja:**
     - En [`GestionCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx), se reemplaza la interfaz operativa por una pantalla de bloqueo dedicada con advertencia visual.
     - Se ocultan y deshabilitan los botones de Nuevo Ingreso, Nuevo Egreso, traslados y el Libro Diario de Movimientos.
     - La única acción disponible es el botón destacado *"Realizar Arqueo y Cerrar Caja Anterior"*.
     - En [`AperturaCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx), se bloquea el formulario de apertura con un mensaje que exige regularizar la caja anterior antes de aperturar un turno hoy.
  3. **Cierre Directo con Arqueo Ciego:**
     - El cajero realiza el conteo físico por denominaciones sin requerir PIN de supervisor.
     - Al confirmar el arqueo (`sp_cerrar_caja`), el sistema sella el saldo, registra la diferencia (cuadrado, sobrante o faltante) y genera la auditoría de cierre con timestamp actual.
  4. **Redirección Automática Post-Cierre:**
     - Al finalizar la visualización del resumen de cierre, el modal redirige automáticamente al cajero a `/caja/apertura` para que inicie formalmente su jornada de hoy.

---

## 6. Traslado de Efectivo entre Sucursales (`sp_registrar_traslado_efectivo_sucursales`)

Permite mover efectivo de una sucursal origen a una sucursal destino de forma atómica y sincronizada:

### 6.1. Reglas Operativas
1. **Selección de Sucursal Destino:** Se listan únicamente las sucursales activas de la misma empresa (`fn_listar_sucursales_activas`), excluyendo automáticamente la sucursal actual para evitar traslados a uno mismo.
2. **Conceptos Contables:**
   - **Egreso en Origen:** Concepto `id_concepto = 7` (`TRASLADO DE EFECTIVO-->SUCURSAL`).
   - **Ingreso en Destino:** Concepto `id_concepto = 22` (`RECEPCIÓN DE EFECTIVO<--SUCURSAL`).
3. **Acreditación Inmediata (Opción A):** El monto se abona de inmediato en la caja abierta actual de la sucursal destino. Si la sucursal destino no tiene ninguna caja abierta, la transacción se rechaza informando al usuario.
4. **Saldo Físico en Origen:** Se permite que el monto supere el saldo actual de efectivo de la caja origen (sobregiro/saldo negativo operativo autorizado).
5. **Campos del Formulario:**
   - **Responsable:** Obligatorio (`*`). Registra la persona encargada de transportar o custodiar el efectivo.
   - **Descripción / Observaciones:** Opcional. El sistema concatena automáticamente la información de trazabilidad:
     - Egreso: `[TRASLADO A SUCURSAL: Nombre Destino]`
     - Ingreso: `[TRASLADO DESDE SUCURSAL: Nombre Origen (Por: Nombre Cajero)]`
6. **Vinculación y Anulación Específica (`sp_anular_traslado_efectivo_sucursales`):**
   - Ambos registros se enlazan mediante la columna bidireccional `movimientos_caja.id_movimiento_vinculado`.
   - Se utiliza el procedimiento especializado `sp_anular_traslado_efectivo_sucursales`, el cual anula automáticamente en cadena el movimiento contraparte en la otra sucursal, restableciendo en tiempo real los saldos de ambas cajas sin eliminar físicamente ningún registro.

---

## 7. Aislamiento Estricto por Sucursal y Auditoría (RN-CAJA-07, RN-CAJA-08)

### 7.1. Cajas Independientes por Sucursal para un Mismo Usuario
- Un empleado asignado a múltiples sucursales puede tener una caja abierta activa en cada sucursal de forma simultánea e independiente.
- Cada caja mantiene su propio saldo inicial, sus propios ingresos y egresos, y su libro diario de movimientos 100% aislado.
- Los procedimientos `sp_aperturar_caja`, `sp_obtener_resumen_caja_activa`, `sp_registrar_movimiento_caja`, `sp_cerrar_caja` y `fn_verificar_caja_abierta` evalúan estrictamente el contexto compuesto `(id_empleado, id_sucursal, id_empresa)`.

### 7.2. Comportamiento en Cambio de Sucursal
- Al ingresar a una sede donde el usuario aún **no ha abierto turno**, el sistema no hereda ni expone movimientos de otras agencias:
  - Muestra la vista limpia: *"No tienes una caja abierta en esta sucursal"* con el botón directo *"Ir a Apertura de Caja"*.

### 7.3. Auditoría de Sucursal para Administradores y Supervisores (`sp_listar_cajas_activas_sucursal`)
- Los usuarios con rol `ADMIN` o `SUPERVISOR` disponen de un selector dinámico en la cabecera de [`GestionCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx):
  1. **"⭐ Mi Caja Personal":** Para consultar y operar su propio turno si abrió caja en esa sede.
  2. **Selector de Cajeros de la Sede:** Lista en tiempo real todos los cajeros con caja abierta en esa sucursal, su rol y su saldo actual.
  3. **Modo Auditoría Protegido:** Al auditar la caja de otro colaborador, se despliega una alerta distintiva y se restringen los botones de ingreso directo y cierre de turno, preservando la inmutabilidad de la custodia física.

---

## 8. Traslado de Efectivo a Agente Bancario (`sp_registrar_traslado_efectivo_agente`)

Permite aprovisionar de dinero físico en efectivo desde la caja del cajero hacia la ventanilla operativa de un agente corresponsal bancario sin restricciones:

### 8.1. Reglas de Negocio Acordadas
1. **Selección Directa de Agente (Sin Selector de Sucursal):**
   - El cajero no requiere seleccionar una sucursal de destino previa.
   - El selector *"Agente Destino \*"* lista directamente todos los agentes activos de la empresa (`sp_listar_agentes_activos_empresa`), mostrando banco, nombre, sucursal asignada, saldos en tiempo real (efectivo y cuenta) y estado de turno.
2. **Sucursales Automáticas:**
   - **Sucursal Origen:** Sucursal activa donde el cajero tiene su caja abierta actualmente.
   - **Sucursal Destino:** Se infiere automáticamente de la asignación del agente (`asignacion_agentes_sucursales`).
3. **Traslado Sin Restricción de Turno (Flexibilidad Operativa):**
   - Se permite trasladar efectivo a cualquier agente activo, **incluso si no tiene turno abierto**.
   - **Advertencia Visual:** Si el agente no tiene turno abierto (`SIN_TURNO`), la interfaz muestra una alerta destacada en el formulario informando que el dinero se acreditará a su saldo general de efectivo. Si tiene turno, muestra al operador activo.
   - **Trazabilidad en Base de Datos:** En `transacciones_agente`, la columna `id_turno_agente` es opcional (nullable); si no hay turno abierto, se guarda en `NULL` e incrementa `agentes_bancarios.saldo_efectivo_actual`. Si hay turno abierto, incrementa tanto el turno como el saldo permanente.
4. **Impacto Contable Exclusivo en Efectivo Físico:**
   - **En Caja (Egreso):** Descuenta del efectivo físico del cajero (`monto_salida = p_monto`, `medio = 'EFECTIVO'`). Concepto `id_concepto = 21` (`TRASLADO DE EFECTIVO-->AGENTE`).
   - **En Agente (Ingreso):** Suma al efectivo físico del agente con `impacto_saldo = 'EFECTIVO'`. Tipo de transacción `id_tipo_transaccion = 32` (`TRASLADO EFECTIVO-->AGENTE`).
5. **Responsable / Entregado:** El campo en la interfaz se bloquea y se asigna de forma automática al cajero emisor de la sesión (`v_nombre_empleado`).
6. **Observaciones:** Campo opcional con concatenación automática para auditoría.
7. **Anulación Específica (`sp_anular_traslado_efectivo_agente`):**
   - Procedimiento dedicado que anula el egreso en caja, anula la transacción en `transacciones_agente` y descuenta directamente el efectivo del turno (si tenía turno asociado) y del saldo general del agente corresponsal.

---

## 9. Procedimientos Especializados de Anulación

Para garantizar alta cohesión y responsabilidad única, la anulación se desacopla en tres procedimientos independientes:
1. `sp_anular_movimiento_caja`: Exclusivo para movimientos ordinarios de caja (ingresos y gastos locales).
2. `sp_anular_traslado_efectivo_sucursales`: Exclusivo para traslados entre sucursales con reversión en cadena bidireccional.
3. `sp_anular_traslado_efectivo_agente`: Exclusivo para traslados a agentes bancarios con reversión de transacción y descuento en ventanilla del corresponsal.

---

## 10. Prohibición Estricta de Movimientos con Fecha Anterior o Posterior (RN-CAJA-10)

- Por estricta regla de negocio y cuadre contable, **por ningún motivo se permite registrar movimientos en una caja con fecha posterior o anterior** al día actual (`cajas.fecha_apertura::date != CURRENT_DATE`).
- **Blindaje en Motor de Base de Datos:**
  - `sp_registrar_movimiento_caja`: Valida que la caja activa tenga `fecha_apertura::date = CURRENT_DATE`. Si es distinta, rechaza la transacción con: *"No se permite registrar movimientos en una caja con fecha distinta al día de hoy. Debe realizar el cierre respectivo."*
  - `sp_registrar_traslado_efectivo_sucursales`: Valida que tanto la caja de origen como la caja receptora de destino correspondan estrictamente a la fecha de hoy.
  - `sp_registrar_traslado_efectivo_agente`: Valida que la caja de origen corresponda estrictamente a la fecha de hoy.
  - `sp_aperturar_caja`: Si el cajero cuenta con una caja abierta de días anteriores, rechaza la creación de una nueva caja con error: *"Tiene una caja abierta pendiente de cierre de una fecha anterior. Debe realizar el cierre antes de aperturar un nuevo turno."*

---

## 11. Vista Dual en Paralelo: Libro Diario y Remesas Recibidas en el Día (`sp_obtener_remesas_recibidas_caja`)

Para brindar visibilidad completa del flujo de efectivo en ventanilla, [`GestionCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx) organiza la pantalla en dos tablas verticales en paralelo (`CCol lg={6}` / `CCol lg={6}`) precedidas por una barra superior general de acciones operativas:

### 11.1. Reglas de Negocio Acordadas
1. **Alcance por Cajero y Sucursal de la Caja:**
   - La segunda tabla consulta mediante `sp_obtener_remesas_recibidas_caja(p_token, p_id_caja)` únicamente las remesas registradas en la fecha de apertura de la caja (`r.fecha_creacion::date = v_caja.fecha_apertura::date`), emitidas en esa sucursal (`r.id_sucursal_origen = v_caja.id_sucursal`) por el cajero titular de la caja activa o auditada (`r.creado_por = v_caja.id_empleado`).
2. **Columnas de la Tabla de Remesas Recibidas:**
   - `Código` (`codigo_remesa`)
   - `Destino` (nombre de la sucursal destino)
   - `Fecha Registro` (`fecha_creacion` con fecha y hora)
   - `Beneficiario` (nombre completo o razón social)
   - `Remitente` (nombre completo o razón social)
   - `Monto Total` (`monto + comision + otros_gastos` conforme a `RN-FIN-03`)
3. **Tratamiento de Remesas Anuladas:**
   - Las remesas en estado `ANULADA` se visualizan con texto tachado y etiqueta `ANULADA` para trazabilidad, pero se excluyen de la sumatoria del **Total Recibido** y de los ingresos de caja.
4. **Impacto Financiero Directo en Caja (`sp_obtener_resumen_caja_activa`, `sp_cerrar_caja`, `sp_listar_cajas_activas_sucursal`):**
   - El monto total (`monto + comision + otros_gastos`) de las remesas recibidas no anuladas del turno se suma automáticamente al indicador **Total Ingresos**, al **Saldo Físico Estimado** (`saldo_actual`), al selector de auditoría de sucursal y al cálculo de `v_saldo_sistema` en el **Arqueo Ciego de Cierre de Caja** (`sp_cerrar_caja`).
5. **Distribución Visual Simétrica:**
   - Los botones **`Nuevo Ingreso`**, **`Nuevo Egreso`** y **`Cerrar Caja`** se ubican en una barra superior general encima de ambas tablas para que las cabeceras de **Libro Diario de Movimientos** y **Remesas Recibidas en el Día** queden alineadas a la misma altura, incluyendo en la segunda tabla un badge con el conteo y el **Total Recibido** calculado en centavos enteros (`RN-FIN-01`).

---

## 12. Resumen Mensual de Cajas (`COffcanvas`), Selector de Fechas y Sustento de Cierre (2026-10-28 20:22:00-05:00)

### 12.1. Objetivo y Alcance
Permitir a cualquier operador (incluido el rol `CAJERO`, además de `SUPERVISOR` y `ADMIN`) consultar cajas históricas por fecha dentro de su sucursal activa, adjuntar el voucher/sustento al finalizar el cierre de turno y desplegar un panel lateral (`COffcanvas`) con el resumen calendario completo del mes.

### 12.2. Reglas de Negocio Acordadas
1. **Carga de Sustento/Miniatura al Terminar el Cierre (`ModalCierreCaja.jsx` y `sp_registrar_voucher_caja`):**
   - Al concluir el arqueo ciego y sellar el cierre de la caja (Paso 2 del modal), se habilita el componente [`VoucherUpload.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/VoucherUpload.jsx) para adjuntar una imagen o PDF como sustento del cierre.
   - Se incorporó la columna `id_caja BIGINT REFERENCES cajas(id_caja)` en la tabla `vouchers` y se liberó la restricción `NOT NULL` sobre `id_remesa` (`ALTER TABLE vouchers ALTER COLUMN id_remesa DROP NOT NULL;`) para permitir vouchers exclusivos de cierre de caja. El procedimiento `sp_registrar_voucher_caja` anula lógicamente cualquier voucher previo de esa caja (`estado = 'ANULADO'`) e inserta el nuevo archivo en estado `'ACTIVO'`.
2. **Sidebar `COffcanvas` de Resumen Mensual ([`PanelHistorialCajasMes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/PanelHistorialCajasMes.jsx) y `sp_listar_resumen_cajas_mes`):**
   - Se invoca mediante el botón **`Cajas del Mes`** ubicado en la barra de **Operaciones de Caja**, junto al selector de fechas y los botones `+ Nuevo Ingreso` y `- Nuevo Egreso`.
   - Toma automáticamente el **Mes y Año** de la fecha elegida en el selector de fechas de la pantalla principal.
   - Genera todos los días calendario del mes (del día `01` al `28/29/30/31`) mostrando las columnas `Fecha`, `Saldo Inicial`, `Saldo Final`, `Estado` y `Miniatura`:
     - **Días sin movimiento:** `saldo_inicial: S/ 0.00`, `saldo_final: S/ 0.00`, estado `SIN APERTURA` y miniatura `-`.
     - **Días con caja `CERRADA`:** `saldo_inicial` de apertura, `saldo_final` contado al cierre, estado `CERRADA` y miniatura interactiva ([`RenderCeldaMedia`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/DataTableGenerico.jsx#L371-L400)) que abre el visor modal de imagen/PDF.
     - **Día actual con caja `ABIERTA`:** `saldo_inicial` de apertura, `saldo_final` con el saldo actual en curso calculado en tiempo real y estado `ABIERTA`.
   - Las filas de la tabla del `COffcanvas` son netamente informativas y no redirigen ni cambian la vista principal al hacer clic.
3. **Selector de Fechas y Modo Solo Lectura en [`GestionCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx):**
   - **Habilitación para Cajeros:** El selector de fechas y el botón del `COffcanvas` están disponibles para el propio cajero en su sucursal activa.
   - **Visualización Post-Cierre en el Día Actual:** Si el cajero ya cerró su caja de hoy, `sp_obtener_resumen_caja_activa` retorna por defecto su última caja cerrada del día en **Modo Solo Lectura**, manteniendo visibles sus saldos, movimientos, remesas recibidas y los controles de fecha y `COffcanvas`.
   - **Actualización Integral al Cambiar Fecha:** Al elegir una fecha pasada, se actualizan las 4 tarjetas superiores de saldos, la tabla de **Libro Diario de Movimientos** y la tabla de **Remesas Recibidas en el Día** de esa caja histórica.
   - **4ta Tarjeta Superior Dual en Cajas Cerradas:** Cuando la caja consultada está `CERRADA`, la 4ta tarjeta muestra simultáneamente el **Físico Contado (Final)** y el **Saldo del Sistema**, junto con el indicador de arqueo (`✓ Cuadrado`, `▲ Sobrante` o `▼ Faltante`).
   - **Bloqueo Estricto de Operaciones en Modo Lectura:** En cajas cerradas o fechas pasadas, los botones `+ Nuevo Ingreso`, `- Nuevo Egreso`, `Cerrar Caja` y `Anular` quedan deshabilitados, permaneciendo activos únicamente el **Selector de Fechas** y el **Botón `Cajas del Mes` (`COffcanvas`)**.

---

## 13. Bloqueo de Registro, Edición, Anulación y Pago de Remesas por Caja Cerrada / Sin Apertura (1 Turno por Día) (2026-10-28 21:41:00-05:00)

### 13.1. Objetivo y Alcance
Garantizar que en cada sucursal exista **una sola apertura y cierre de caja por día**, y que las operaciones de **Recepción de Remesas** (`/remesas/recepcion`) y **Entrega de Remesas** (`/remesas/entrega`) queden bloqueadas para **todos los roles** (`CAJERO`, `SUPERVISOR`, `ADMIN`) cuando la caja de la sucursal esté cerrada o aún no se haya aperturado hoy.

### 13.2. Reglas de Negocio Acordadas
1. **Una Sola Apertura y Cierre por Día (`sp_aperturar_caja` y `fn_verificar_estado_caja`):**
   - Una vez cerrada la caja del día en una sucursal (`estado = 'CERRADA'` y `fecha_apertura::date = CURRENT_DATE`), el sistema impide aperturar un nuevo turno hasta el día siguiente.
   - `fn_verificar_estado_caja` retorna explícitamente `estado_caja = 'CERRADA_HOY'` cuando la caja del día ya fue cerrada, y [`AperturaCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx) muestra una tarjeta informativa con acceso directo a `/caja/cajas` en modo lectura.
2. **Obligatoriedad de Caja `ABIERTA` Hoy para Remesas (Todos los Roles):**
   - **Registro (`sp_guardar_remesa` y `sp_registrar_remesa_fraccionada`):** Exige que exista una caja `ABIERTA` hoy en `p_id_sucursal_origen`.
   - **Edición y Anulación (`sp_actualizar_remesa` y `sp_anular_remesa`):** Exige que exista una caja `ABIERTA` hoy en la sucursal de origen de la remesa para evitar que se altere el cuadre de una caja ya cerrada.
   - **Pago / Entrega en TODAS las Formas de Pago (`sp_pagar_remesa_efectivo`, `sp_pagar_fraccion_remesa_efectivo`, `sp_pagar_remesa_asociado`, `sp_pagar_remesa_asociado_fraccion`, `sp_pagar_remesa_agente`, `sp_pagar_remesa_agente_fraccion`):** Exige que exista una caja `ABIERTA` hoy en la sucursal activa donde se procesa la entrega, tanto para *Efectivo* como para *Desde Asociado* y *Desde Agente*.
3. **Acciones Siempre Habilitadas (`Imprimir Ticket` y `Subir/Ver Voucher`):**
   - Aunque la caja se encuentre cerrada o sin abrir, el operador conserva habilitadas las opciones de **Imprimir Ticket** y **Subir / Visualizar Voucher** tanto en Recepción como en Entrega de Remesas.
4. **Modo Solo Lectura Visual en [`ReceptorRemesas.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/ReceptorRemesas.jsx) y [`EntregaRemesas.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/EntregaRemesas.jsx):**
   - Cuando la caja no está en estado `'ABIERTA_HOY'`, ambas vistas despliegan un banner superior informativo (`Caja Cerrada` o `Sin Caja Abierta Hoy`) y deshabilitan los botones **`Nuevo Giro`**, **`Editar`**, **`Anular`** y **`Entregar / Pagar`**.

---

## 14. Tabla Interactiva y Repliegue Automático en Traslado de Efectivo a Agente (2026-11-01 23:20:00-05:00)

### 14.1. Objetivo y Alcance
Homologar la experiencia de usuario y optimización de espacio vertical en el panel lateral de "Registrar Egreso" ([`PanelMovimientosCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/PanelMovimientosCaja.jsx)) para el concepto **"TRASLADO DE EFECTIVO-->AGENTE"** (`id_concepto = 21`), reemplazando el selector desplegable tradicional por una tabla interactiva ([`DataTableGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/DataTableGenerico.jsx)) con buscador integrado y mecanismo de repliegue automático al seleccionar un agente.

### 14.2. Reglas y Comportamiento Implementado
1. **Ampliación Dinámica del Offcanvas:**
   - Se configuró `necesitaAnchoExtendido = esCualquierTrasladoCuenta || esTrasladoAgente`, expandiendo automáticamente el ancho del panel lateral a `48vw` (`minWidth: 620px`) cuando se selecciona "TRASLADO DE EFECTIVO-->AGENTE" para permitir una visualización holgada y cómoda de la tabla de agentes.
2. **Tabla Interactiva de Agentes Destino:**
   - Utiliza [`DataTableGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/DataTableGenerico.jsx) mostrando:
     - **Banco y Logo:** Con [`LogoEntidad`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/LogoEntidad.jsx) circular, logo y número de cuenta.
     - **Nombre Agente y Sucursal:** Identificación clara de la agencia y sucursal.
     - **Saldo en Cuenta:** Formato de moneda con color dinámico.
     - **Saldo en Efectivo Actual:** Formato en Soles (`formatMoneySoles`) con color verde/rojo según el balance.
   - Dispone de buscador en tiempo real y selección ergonómica mediante **doble clic** en la fila (`handleDobleClickAgente`).
3. **Repliegue Automático al Seleccionar:**
   - Al hacer doble clic en el agente deseado, la tabla se oculta (repliega) de inmediato.
   - En su lugar se despliega una tarjeta destacada ([`CardGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/CardGenerico.jsx)) con borde warning, logo del banco, nombre del agente, sucursal, saldo en efectivo actual y el estado de su turno (🟢 Abierto u ⚠️ Sin Turno).
   - Incluye el botón **"Cambiar"** (`<CButton color="warning" variant="outline" size="sm">`), que al pulsarse deselecciona el agente y re-despliega la tabla interactiva de inmediato.
4. **Validaciones y Alertas de Turno:**
   - Si el agente seleccionado no tiene turno abierto, se muestra `<CAlert color="warning">` informando que el dinero se acreditará a su saldo general de efectivo.
   - Si tiene turno abierto, `<CAlert color="info">` indica el operador activo y sucursal.
   - Al pulsar "Registrar", si no se ha seleccionado un agente de la tabla, se alerta con mensaje explícito guiando al usuario a realizar doble clic sobre la fila.




