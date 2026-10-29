# Módulo: Remesas — Entrega y Liquidación

**Estado:** Operativo  
**Ruta Frontend:** `/remesas/entrega`  
**Vistas y Componentes:** [`EntregaRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/EntregaRemesas.jsx), [`TablaEntregaRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/TablaEntregaRemesas.jsx), [`PanelPagarRemesa.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/PanelPagarRemesa.jsx)  
**Servicio Principal:** [`src/services/remesasService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/remesasService.js)  
**Tablas BD:** `remesas`, `remesas_fracciones`, `movimientos_caja`, `transacciones_cuenta_empresa`, `cuentas_empresa`, `transacciones_agente`, `agentes_bancarios`, `turnos_agente`

---

## 1. Propósito y Alcance

Gestionar el pago y desembolso de fondos a los beneficiarios de remesas que acuden a las sucursales de destino o reciben transferencias, ofreciendo trazabilidad total y soporte para liquidación tanto en efectivo físico como mediante cuentas corporativas bancarias de la empresa.

---

## 2. Modalidades de Liquidación

### 2.1. Modalidad A: Pago en Efectivo (Ventanilla)
- **Impacto:** Desembolso físico desde la caja del cajero.
- **Registro:** Inserta un movimiento de egreso en `movimientos_caja` vinculando la llave foránea `id_remesa`.
- **Condición:** Requiere que el cajero posea una caja abierta en su turno y saldo en efectivo suficiente.
- **SP Backend:** `sp_pagar_remesa_efectivo`.

### 2.2. Modalidad B: Pago "Desde Asociado" (Cuenta Corporativa)
- **Impacto:** Liquidación vía transferencia o abono desde una cuenta bancaria de la empresa (`cuentas_empresa`).
- **Aislamiento Total:** **No genera movimientos en la caja física** del cajero. Se registra exclusivamente en `transacciones_cuenta_empresa`.
- **Permisividad de Sobregiro:** El sistema permite que la cuenta bancaria de la empresa opere con saldo negativo (línea de crédito/sobregiro comercial).
- **Anti-Duplicados:** Obliga a ingresar el `nro_operacion` emitido por el banco y valida que no haya sido registrado previamente en la misma cuenta.
- **Multi-Divisa:** Permite liquidar remesas en Dólares debitando de cuentas en Soles o viceversa, aplicando el tipo de cambio pactado con precisión a 2 decimales.
- **SPs Backend:** `sp_pagar_remesa_asociado` y `sp_pagar_remesa_asociado_fraccion`.

### 2.3. Modalidad C: Pago "Desde Agente" (Agente Corresponsal Bancario)
- **Impacto:** Liquidación debitando exclusivamente del **Saldo en Cuenta** del agente bancario seleccionado (`agentes_bancarios.saldo_cuenta_actual` y `turnos_agente.saldo_cuenta_actual`).
- **Aislamiento Total:** **No genera movimientos en la caja física** general de la sucursal ni en el saldo de efectivo de gaveta del agente.
- **Registro Transaccional:** Inserta un registro en `transacciones_agente` con `id_tipo_transaccion = 42`, `naturaleza = 'EGRESO'`, `monto_cuenta_sal = monto_debito`, vinculando `id_remesa` y `id_turno_agente`.
- **Condición de Turno Activo:** Requiere obligatoriamente que el agente seleccionado tenga un turno abierto (`estado = 'ABIERTA'`). Los agentes sin turno activo se muestran deshabilitados con advertencia visual de bloqueo.
- **Permisividad de Sobregiro:** Permite que la cuenta del agente opere en negativo con advertencia explícita en pantalla.
- **Anti-Duplicados:** El `nro_operacion` es obligatorio y se valida anti-duplicados contra todas las remesas activas (no anuladas).
- **Liquidación Fraccionada:** Soporta liquidar fracciones individuales enlazando `remesas_fracciones.id_transaccion_agente`.
- **SPs Backend:** `sp_pagar_remesa_agente` y `sp_pagar_remesa_agente_fraccion`.

---

## 3. Emisión de Doble Comprobante Térmico

Al confirmarse la liquidación exitosa de la remesa, el frontend dispara automáticamente el componente de impresión térmica ([`ModalImprimirTicket.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/ModalImprimirTicket.jsx)):

1. **Ticket de Entrega (Cliente):** Entrega al beneficiario con fecha, hora, monto neto recibido, comisión, tipo de cambio y remitente.
2. **Ticket Control Interno (Sucursal):** Copia para auditoría física con casillero rotulado para la **firma y huella digital** del beneficiario, garantizando no repudio.

---

## 4. Procedimientos Almacenados Involucrados

| Procedimiento | Descripción |
| :--- | :--- |
| `sp_listar_remesas_pendientes` | Lista remesas en estado `REGISTRADA` o `COBRADA_PARCIALMENTE`, más las remesas en estado `COBRADA` liquidadas en la fecha actual (según zona horaria de Perú). Aplica visibilidad por sucursal (si es destino o entrega) y ordenamiento por última actividad (`COALESCE(fecha_entrega, fecha_creacion) DESC`). |
| `sp_pagar_remesa_efectivo` | Registra el pago en efectivo, descuenta de la caja y actualiza la remesa a `COBRADA`. |
| `sp_pagar_remesa_asociado` | Realiza el débito en la cuenta bancaria corporativa, crea la transacción bancaria y liquida la remesa completa. |
| `sp_pagar_remesa_asociado_fraccion` | Liquida una fracción específica mediante cuenta bancaria y actualiza el estado cabecera según corresponda. |
| `sp_pagar_remesa_agente` | Realiza el débito en la cuenta del agente bancario, inserta en `transacciones_agente` con tipo 42 y liquida la remesa completa (`origen_pago = 'AGENTE'`). |
| `sp_pagar_remesa_agente_fraccion` | Liquida una fracción específica debitando de la cuenta del agente bancario (tipo 42) y vincula `id_transaccion_agente`. |
| `sp_obtener_datos_ticket_remesa` | Recupera toda la metadata necesaria para la diagramación del ticket de impresión. |

---

## 5. Bloqueo por Estado de Caja de la Sucursal (`RN-CAJ-09`) (2026-10-28 21:41:00-05:00)

- **Obligatoriedad de Caja Abierta Hoy:** Para entregar o pagar una remesa en cualquiera de sus modalidades (**Efectivo**, **Desde Asociado** o **Desde Agente**), la sucursal activa debe contar obligatoriamente con una caja en estado `'ABIERTA'` del día actual (`fecha_apertura::date = CURRENT_DATE`), aplicando para todos los roles (`CAJERO`, `SUPERVISOR`, `ADMIN`).
- **Comportamiento al Cerrar la Caja del Día:** Una vez cerrada la caja del día (`estado_caja = 'CERRADA_HOY'`), o cuando aún no se ha aperturado caja hoy (`'SIN_CAJA_HOY'`), [`EntregaRemesas.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/EntregaRemesas.jsx) y [`TablaEntregaRemesas.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/componentes/TablaEntregaRemesas.jsx) entran en **Modo Solo Lectura**, mostrando una alerta superior y deshabilitando el botón **`Entregar / Pagar`**, mientras mantienen habilitadas las opciones de **Imprimir Ticket** y **Subir / Ver Voucher**.

