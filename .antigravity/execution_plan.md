# Plan de Ejecución - Sistema de Remesas

## Tareas de la sesión actual (Modal Creación Rápida & Buscador)
- [x] 1. Ampliar `ModalCreacionRapidaClientes.jsx` para soportar distintos tipos de documento, dígito verificador y arrays dinámicos de billeteras y cuentas.
- [x] 2. Implementar validaciones en tiempo real (`isPartial...`) en todos los inputs del Modal.
- [x] 3. Actualizar la función de guardado para usar el servicio completo `sp_guardar_cliente_completo`.
- [x] 4. Conectar `ModalCreacionRapidaClientes` con `BuscadorCliente` para que el objeto completo fluya hacia el padre y se pre-seleccione automáticamente sin recargar datos.

## Tareas prioritarias para la siguiente sesión
1. Finalizar la lógica de guardado en `SidebarCliente.jsx` (AdminClientes), que tiene un comportamiento similar, para que esté completamente funcional.
2. Desarrollar la **Fase 3**: Ampliar `SidebarCliente.jsx` para gestionar Billeteras Digitales y Cuentas Bancarias del cliente desde el mismo panel lateral (replicando el enfoque usado hoy en el Modal).
3. Habilitar la búsqueda y filtrado en tiempo real y la edición completa en la tabla de `AdminClientes.jsx`.

## Implementación de Reversos y Multi-divisa (`remesas`)

### 🗄️ FASE 1: Plan de Implementación - Backend (Base de Datos)

**1. Configuración de Tipos de Transacción**
- [ ] Se insertará o verificará la existencia de los nuevos tipos de transacción en la tabla `tipos_transaccion` para asegurar la auditoría correcta:
  - `PAGO_REMESA` (Naturaleza: EGRESO)
  - `REVERSO_REMESA` (Naturaleza: INGRESO)

**2. Actualización de `sp_guardar_remesa` (Envío)**
- [ ] **Cambio de Firma:** Se añadirán los parámetros `p_origen_pago`, `p_otros_gastos`, `p_moneda_pago` y `p_tipo_cambio`.
- [ ] **Lógica:** Al insertar en la tabla `remesas`, se guardarán estos nuevos datos. Los gastos extras (`otros_gastos`) se considerarán parte del costo inicial para el remitente.

**3. Creación de `sp_pagar_remesa` (Liquidación / Entrega)**
- [ ] **Objetivo:** Registrar formalmente que el dinero fue entregado al beneficiario y asentar la salida de fondos.
- [ ] **Firma:** Recibirá `p_id_remesa`, `p_origen_pago` (EFECTIVO, AGENTE, ASOCIADO) y el identificador del módulo (`p_id_caja`, `p_id_turno_agente` o `p_id_cuenta_empresa`).
- [ ] **Lógica Operativa:**
  1. Validar la sesión y que la remesa esté en estado `REGISTRADA`.
  2. Actualizar la tabla `remesas`: cambiar estado a `COBRADA`, registrar `fecha_entrega`, `entregado_por` y confirmar el `origen_pago`.
  3. **Switch dinámico:** Dependiendo del `origen_pago`, insertar un **EGRESO** usando el tipo `PAGO_REMESA` en:
     - `movimientos_caja` (si salió de la caja física).
     - `transacciones_agente` (si salió del Yape/Cajero corresponsal).
     - `transacciones_cuenta_empresa` (si salió de la cuenta corporativa).

**4. Creación de `sp_reversar_remesa` (Rebote de Transferencia)**
- [ ] **Objetivo:** Deshacer un pago fallido sin borrar el historial, emitiendo un contra-asiento.
- [ ] **Firma:** Recibirá `p_id_remesa` y `p_motivo` (TEXT).
- [ ] **Lógica Operativa:**
  1. Validar que la remesa esté `COBRADA`.
  2. Actualizar la tabla `remesas`: regresar estado a `REGISTRADA` y concatenar el motivo del error en el campo `observacion`.
  3. **Contra-asiento Automático:** Leer el `origen_pago` original de la remesa e insertar un **INGRESO** por el monto exacto (usando el tipo `REVERSO_REMESA`) en la tabla correspondiente (Caja, Agente o Cuenta).

**5. Actualización de `sp_listar_remesas_dia`**
- [ ] Asegurarnos de que la consulta devuelva `origen_pago`, `otros_gastos`, `moneda_pago` y `tipo_cambio` para que el frontend pueda mostrarlos.

---

### 💻 FASE 2: Plan de Implementación - Frontend (React / UI)

**1. Formulario de Envío de Remesas**
- [ ] Agregar *inputs* (con formato numérico estricto) para **Moneda de Pago** (Select), **Tipo de Cambio** y **Otros Gastos**.
- [ ] Actualizar el cálculo dinámico del recibo: `Total a cobrar = Monto + Comisión + Otros Gastos`.
- [ ] Actualizar el servicio que invoca a `sp_guardar_remesa`.

**2. Modal/Vista de Pago de Remesas (Liquidación)**
- [ ] Crear el componente que permita al operador seleccionar cómo está entregando la plata (**Origen de Pago**: Caja Física, Cuenta Agente o Cuenta Empresa).
- [ ] Enviar estos datos al nuevo `sp_pagar_remesa` para efectuar el egreso contable correctamente.

**3. Funcionalidad de Reverso de Pago**
- [ ] En la tabla de remesas del día, añadir la acción **"Reversar Pago"** (solo visible para remesas en estado `COBRADA`).
- [ ] Abrir un modal simple (sweetalert o modal de CoreUI) solicitando el motivo obligatorio del reverso.
- [ ] Consumir el nuevo servicio que apunte a `sp_reversar_remesa` y refrescar la tabla.
