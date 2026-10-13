# Plan de Ejecución: Módulo de Pago de Remesas "Desde Asociado"

## 1. Contexto y Objetivos

- **Módulo:** Pago de Remesas - Modalidad *"Pago Desde Asociado"* (Liquidación mediante cuenta bancaria corporativa de la empresa).
- **Componente Principal Frontend:** `src/views/remesas/componentes/PanelPagarRemesa.jsx`.
- **Servicios:** `src/services/cuentasEmpresaService.js`, `src/services/remesasService.js`.
- **Procedimientos Almacenados (Backend Supabase):** 
  - `fn_listar_cuentas_empresa_por_empleado` (nuevo en `funciones_remesas.sql`).
  - `sp_pagar_remesa_asociado` (actualizado en `crud_remesas.sql`).
  - `sp_pagar_remesa_asociado_fraccion` (actualizado en `crud_remesas.sql`).

---

## 2. Matriz de Reglas de Negocio Aprobadas

1. **Aislamiento de Caja Diaria (Regla 1):**
   - El pago de remesa desde cuenta corporativa no afecta la caja física del cajero.
   - No genera registros en `movimientos_caja`.
   - Se registra de manera 100% aislada en `transacciones_cuenta_empresa`.

2. **Permisividad de Sobregiro (Regla 2):**
   - Las cuentas corporativas (`cuentas_empresa`) permiten saldo negativo / sobregiro.
   - El sistema no bloquea la operación si el monto a pagar excede el `saldo_actual`.
   - Se aplica el débito directo a `cuentas_empresa.saldo_actual`.

3. **Autodetección de Saldo Inicial Diario (Regla 3):**
   - La cuenta no requiere aperturas manuales diarias y opera continuamente 24/7.
   - Al registrar la primera transacción del día para una cuenta empresa en `transacciones_cuenta_empresa`:
     - El sistema verifica si existe registro en `saldos_cuenta_empresa` para `CURRENT_DATE`.
     - Si no existe, lo inserta automáticamente registrando `saldo_inicial = saldo_actual` (antes del débito) y actualiza `saldo_final`.
     - Si ya existe, actualiza el `saldo_final` acumulado.

4. **Restricción de Acceso y Asignación de Cuentas (Regla 4):**
   - Los operadores regulares solo pueden visualizar y operar cuentas corporativas activas que tengan explícitamente asignadas en `asignacion_cuenta_empleado` (`estado = 'ACTIVO'`).
   - Los usuarios con rol `ADMIN` o `SUPERVISOR` (o `id_sucursal = 0`) pueden visualizar y operar todas las cuentas de la empresa.
   - Esta restricción se aplica en la función `fn_listar_cuentas_empresa_por_empleado` y se valida en los procedimientos de pago (`sp_pagar_remesa_asociado` y `sp_pagar_remesa_asociado_fraccion`).

5. **Multi-Divisa Flexible (Regla 5):**
   - Se permite pagar remesas en Dólares desde cuentas en Soles o viceversa.
   - Se calcula el débito preservando 2 decimales (`numeric(12,2)`) aplicando el tipo de cambio pactado en la remesa (`tipo_cambio`).

6. **Control Anti-Duplicados de Operación (Regla 6):**
   - Solo es obligatorio registrar el `nro_operacion` bancario (no se exige imagen de voucher en este panel).
   - El sistema valida estrictamente que dicho `nro_operacion` no se encuentre registrado previamente en la misma cuenta empresa en estado `'ACTIVO'`.

7. **Trazabilidad y Doble Ticket (Regla 7):**
   - Los campos `nro_cuenta` y `nro_cuenta_dest` en `transacciones_cuenta_empresa` se mantienen en `NULL` para este tipo de pago.
   - Al completarse el pago (total o de fracción), el sistema dispara la visualización e impresión en pantalla del **Ticket de Entrega** (Cliente) y el **Ticket Control Interno - Entrega** (Copia Operador con firma y huella).

---

## 3. Plan de Cambios Técnicos

### Backend (PostgreSQL / Supabase)
- **Creación de `fn_listar_cuentas_empresa_por_banco_saldo`:**
  Lista las cuentas activas del banco para la empresa retornando la columna `saldo_actual`, moneda y datos del empleado asignado.
- **Creación de `fn_listar_cuentas_empresa_por_empleado`:**
  Filtra las cuentas por empresa, banco y asignación del empleado autenticado (o todas si es Administrador).
- **Actualización de `sp_pagar_remesa_asociado` y `sp_pagar_remesa_asociado_fraccion`:**
  - Corrección de enums en inserción por defecto de `tipos_transaccion` (`CUENTA_EMPRESA`, `CUENTA`).
  - Validación anti-duplicados de `p_nro_operacion` para la cuenta.
  - Validación de autorización de cuenta (`asignacion_cuenta_empleado`).
  - Lógica de inserción automática de saldo inicial en `saldos_cuenta_empresa` si es el primer movimiento del día.
  - Conversión de divisa respetando 2 decimales.

### Frontend (React 19 / CoreUI)
- **`src/services/cuentasEmpresaService.js`:**
  - Agregar método `listarCuentasPorBancoSaldo` invocando la RPC `fn_listar_cuentas_empresa_por_banco_saldo`.
- **`src/views/remesas/componentes/PanelPagarRemesa.jsx`:**
  - Emplear `cuentasEmpresaService.listarCuentasPorBancoSaldo` para cargar las cuentas del banco seleccionado.
  - Agregar columna visible **Saldo Actual** formateada por divisa en el `DataTableGenerico`.
  - Mostrar el saldo disponible en el resumen de la cuenta seleccionada.
  - Asegurar que al ejecutar el pago exitoso se dispare el modal de doble ticket (`ModalImprimirTicket` con `tipoTicket="entrega"`).
