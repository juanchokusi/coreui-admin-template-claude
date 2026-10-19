# Módulo: Remesas — Entrega y Liquidación

**Estado:** Operativo  
**Ruta Frontend:** `/remesas/entrega`  
**Vistas y Componentes:** [`EntregaRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/EntregaRemesas.jsx), [`TablaEntregaRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/TablaEntregaRemesas.jsx), [`PanelPagarRemesa.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/PanelPagarRemesa.jsx)  
**Servicio Principal:** [`src/services/remesasService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/remesasService.js)  
**Tablas BD:** `remesas`, `remesas_fracciones`, `movimientos_caja`, `transacciones_cuenta_empresa`, `cuentas_empresa`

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

---

## 3. Emisión de Doble Comprobante Térmico

Al confirmarse la liquidación exitosa de la remesa, el frontend dispara automáticamente el componente de impresión térmica ([`ModalImprimirTicket.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/ModalImprimirTicket.jsx)):

1. **Ticket de Entrega (Cliente):** Entrega al beneficiario con fecha, hora, monto neto recibido, comisión, tipo de cambio y remitente.
2. **Ticket Control Interno (Sucursal):** Copia para auditoría física con casillero rotulado para la **firma y huella digital** del beneficiario, garantizando no repudio.

---

## 4. Procedimientos Almacenados Involucrados

| Procedimiento | Descripción |
| :--- | :--- |
| `sp_listar_remesas_pendientes` | Filtra las remesas en estado `REGISTRADA` o `COBRADA_PARCIALMENTE` asignadas a la sucursal actual del operador. |
| `sp_pagar_remesa_efectivo` | Registra el pago en efectivo, descuenta de la caja y actualiza la remesa a `COBRADA`. |
| `sp_pagar_remesa_asociado` | Realiza el débito en la cuenta bancaria corporativa, crea la transacción bancaria y liquida la remesa completa. |
| `sp_pagar_remesa_asociado_fraccion` | Liquida una fracción específica mediante cuenta bancaria y actualiza el estado cabecera según corresponda. |
| `sp_obtener_datos_ticket_remesa` | Recupera toda la metadata necesaria para la diagramación del ticket de impresión. |
