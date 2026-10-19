# Historial de Desarrollo — Módulo de Operaciones Cuentas/Empresa

**Fecha de Implementación:** 2026-10-16  
**Módulo:** Cuentas Empresa — Operaciones y Movimientos Diarios  
**Ruta Principal:** `/cuentas/operaciones`  
**Tecnologías:** React 19, CoreUI React 5.x, PostgreSQL 15+ (Supabase RPC), Vite 8.x  

---

## 1. Objetivo y Alcance del Módulo

### 1.1. Objetivo
Implementar un submódulo operativo para la administración, registro y consulta en tiempo real de los movimientos bancarios (ingresos y egresos) sobre las **cuentas bancarias corporativas (`cuentas_empresa`)** asignadas a empleados/asociados de la empresa.

### 1.2. Alcance
- **Visor Principal:** Tabla transaccional con listado de movimientos de la cuenta seleccionada, filtro dinámico por fecha, resumen de cabecera (banco, número de cuenta, empleado titular, saldo disponible y moneda), anulación controlada con reversión de saldos y reimpresión de tickets térmicos.
- **Panel Lateral (Sidebar / Offcanvas):**
  - **Parte 1 (Selector de Cuenta):** Tabla compacta con buscador predictivo local, filtrado de cuentas activas y selección obligatoria mediante **doble clic (`onDoubleClick`)**.
  - **Parte 2 (Formulario de Movimiento):** Selector de tipos de transacción filtrados por `modo_cuenta = 'EMPRESA'`, cálculo y advertencia de sobregiro comercial en tiempo real, validación estricta de voucher a solo dígitos numéricos, observaciones y guardado seguro.
- **Aislamiento Operativo:** Capacidad de operar 24/7 sin dependencia ni afectación de los turnos ni el arqueo de la caja física diaria.
- **Auditoría e Inmutabilidad:** Prohibición estricta de borrado físico (`DELETE`); las anulaciones generan un estado `'ANULADO'` y contra-asiento de reversión automática de saldos.

---

## 2. Reglas de Negocio Acordadas

| Código | Regla de Negocio | Detalle Funcional |
| :--- | :--- | :--- |
| **RN-MCE-01** | **Aislamiento de Caja Física** | Los movimientos de cuenta empresa no impactan la caja física de ventanilla ni requieren turno de caja abierto. |
| **RN-MCE-02** | **Disponibilidad 24/7** | Habilitado para ejecutarse en cualquier momento (operaciones nocturnas, domingos, feriados o fuera de horario comercial). |
| **RN-MCE-03** | **Sincronización Dual de Saldos** | Cada movimiento actualiza atómicamente `cuentas_empresa.saldo_actual` y el registro de la fecha en `saldos_cuenta_empresa.saldo_final`. |
| **RN-MCE-04** | **Sobregiro Comercial Permitido** | Se permite registrar egresos aun si superan el saldo disponible (líneas de crédito bancarias). Se emite advertencia visual pero no bloquea el guardado. |
| **RN-MCE-05** | **Anti-duplicación de Voucher** | Si se suministra número de operación, la BD valida que no exista previamente para la misma cuenta en transacciones activas. |
| **RN-MCE-06** | **Control de Permisos** | El usuario debe poseer rol `ADMIN`/`SUPERVISOR` o tener la cuenta activamente asignada a su código de empleado. |
| **RN-MCE-07** | **Inmutabilidad y Reversión** | Prohibido el `DELETE`. Las anulaciones cambian el estado a `'ANULADO'` y revierten el saldo en base de datos. Requieren motivo mínimo de 10 caracteres. |
| **RN-MCE-08** | **Ruta y Enrutamiento** | Montado en `/cuentas/operaciones` (con alias de compatibilidad en `/remesas/cuentas-empresa`). |
| **RN-MCE-09** | **Selección por Doble Clic** | La selección de la cuenta en el panel lateral se ejecuta exclusivamente al hacer doble clic (`onDoubleClick`), evitando selecciones accidentales. |
| **RN-MCE-10** | **Estado Inicial Limpio** | Si no hay cuenta seleccionada, el visor muestra un placeholder intuitivo invitando a seleccionar una cuenta bancaria. |
| **RN-MCE-11** | **Naturaleza Automática** | Al seleccionar el tipo de transacción, se deduce automáticamente si es `INGRESO` (+) o `EGRESO` (-) con su respectivo badge visual. |
| **RN-MCE-12** | **Ticket Térmico Opcional** | Al guardar o consultar una transacción, se habilita la emisión e impresión de un ticket monocromo de 80mm. |
| **RN-MCE-13** | **Validación de Voucher Numérico** | El número de operación bancaria debe contener exclusivamente caracteres numéricos (`0-9`). |

---

## 3. Casuísticas Identificadas y Resolución

### Casuística 1: Selección accidental de cuentas con un solo clic
- **Problema:** En la primera versión de la tabla del panel lateral, hacer un clic simple seleccionaba la cuenta y modificaba el contexto del formulario mientras el operador buscaba o se desplazaba por la lista.
- **Resolución:** Se eliminó el listener `onClick` de la fila y se reservó la selección exclusivamente al evento `onDoubleClick`. Se incorporó además la clase `user-select-none` para evitar que el texto de la cuenta quede seleccionado o resaltado en azul por el navegador al realizar dos clics continuos.

### Casuística 2: `p_id_tipo_transaccion` nulo/NaN al enviar el formulario
- **Problema:** El componente `SelectGenerico` encapsula `react-select` y emite un objeto estructurado `{ value, label }` en lugar del valor primitivo o evento de input nativo `e.target.value`. El formulario extraía `e.target.value`, provocando que el valor enviado al procedimiento RPC fuera `null`/`NaN`.
- **Resolución:** Se refactorizó la función `handleTipoChange(opcion)` para obtener de forma segura `opcion?.value`, validando numéricamente su presencia antes de construir el payload.

### Casuística 3: Ingreso de caracteres alfanuméricos o espacios en número de voucher
- **Problema:** Los operadores podían ingresar letras, guiones o espacios en el campo de número de operación bancaria, lo que dificultaba las conciliaciones bancarias automatizadas.
- **Resolución:** Se implementaron dos validadores regex en `src/utils/validaciones.js`:
  - `isPartialNumeroOperacion(val)` (`/^\d*$/`): Bloquea en tiempo real cualquier tecla o texto pegado que no consista estrictamente en dígitos.
  - `isValidNumeroOperacion(val)` (`/^\d+$/`): Validación final defensiva previa al envío en `handleSubmit`.
  - Se añadieron los atributos HTML5 `inputMode="numeric"` y `pattern="[0-9]*"`.

### Casuística 4: Sobregiro comercial en cuentas corrientes
- **Problema:** Ciertas cuentas corporativas manejan línea de sobregiro o saldo en tránsito. Bloquear transacciones por saldo insuficiente interrumpiría la operativa bancaria.
- **Resolución:** Se implementó un cálculo reactivo de `saldoResultante`. Si la naturaleza es `EGRESO` y el monto excede el `saldoActual`, se despliega un aviso destacado en amarillo (`CAlert` con icono de advertencia) que informa que la cuenta quedará con saldo negativo (indicando el valor proyectado), permitiendo continuar el guardado sin trabas comerciales.

### Casuística 5: Filtrado de tipos de transacción por `modo_cuenta`
- **Problema:** El procedimiento almacenado original devolvía tipos de transacción de caja general y remesas ajenos a las operaciones de cuentas bancarias.
- **Resolución:** Se adaptó el procedimiento `sp_listar_tipos_transaccion_modocuenta(p_token, p_modo_cuenta)` en `funciones_remesas.sql` y `sp_operaciones_cuentas_empresa.sql` para filtrar estrictamente por `modo_cuenta = 'EMPRESA' OR modo_cuenta = 'AMBOS'`, garantizando que solo aparezcan conceptos pertinentes (Depósitos, Transferencias, Comisiones, Retiros, etc.).

### Casuística 6: Desincronización de campos del formulario al cambiar de cuenta
- **Problema:** Si el usuario seleccionaba una cuenta, llenaba parcialmente un monto y cambiaba a otra cuenta bancaria, los campos quedaban con los valores previos.
- **Resolución:** Se incorporó la propiedad `key={cuentaSeleccionada?.id_cuenta_empresa || 'sin-cuenta'}` al invocar `FormularioMovimientoCuenta` dentro de `PanelOperacionesCuenta.jsx`, garantizando que React destruya y remonte un estado limpio de formulario ante cada cambio de cuenta.

### Casuística 7: Anulación de transacciones con auditoría y reversión
- **Problema:** Se requería revertir transacciones erróneas sin vulnerar la trazabilidad financiera.
- **Resolución:** Se diseñó el modal `ModalAnularMovimiento.jsx` exigiendo motivo justificado (mínimo 10 caracteres) y se conectó con `sp_anular_movimiento_cuenta_empresa`, el cual valida roles (`ADMIN` o `SUPERVISOR`), cambia el estado a `'ANULADO'` y ejecuta el contra-asiento matemático inverso en `cuentas_empresa.saldo_actual` y `saldos_cuenta_empresa.saldo_final`.

### Casuística 8: Formato de impresión para comprobantes térmicos
- **Problema:** Los operadores necesitaban comprobantes físicos rápidos para sustento de caja u operaciones con asociados.
- **Resolución:** Se creó `TicketMovimientoCuenta.jsx` con estilos CSS `@media print` optimizados para impresoras térmicas de 80mm, mostrando membrete, cuenta, tipo de movimiento, monto destacado, saldo anterior y saldo resultante, voucher, fecha/hora y firma.

---

## 4. Cambios Realizados en el Sistema

### 4.1. Base de Datos (PostgreSQL / Supabase)
- **`src/database/sp_operaciones_cuentas_empresa.sql`:**
  - `sp_listar_tipos_transaccion_empresa(p_token UUID)`
  - `sp_registrar_movimiento_cuenta_empresa(...)`
  - `sp_listar_movimientos_cuenta_empresa(...)`
  - `sp_anular_movimiento_cuenta_empresa(...)`
- **`src/database/funciones_remesas.sql`:**
  - Corrección de `sp_listar_tipos_transaccion_modocuenta(p_token UUID, p_modo_cuenta VARCHAR)` para filtrar por `modo_cuenta`.

### 4.2. Capa de Servicios
- **`src/services/cuentasEmpresaService.js`:**
  - `listarTiposTransaccionEmpresa(token)`
  - `registrarMovimientoCuenta(token, payload)` con validaciones y coerción numérica estricta.
  - `listarMovimientosCuenta(token, idCuentaEmpresa, fecha)`
  - `anularMovimientoCuenta(token, idTransaccionCuenta, motivo)`

### 4.3. Utilidades y Validaciones
- **`src/utils/validaciones.js`:**
  - Inclusión de `isPartialNumeroOperacion(val)` para control en tiempo real de voucher.
  - Inclusión de `isValidNumeroOperacion(val)` para comprobación estricta de solo números.

### 4.4. Componentes UI (Frontend)
- **`src/views/cuentas/OperacionesCuentas.jsx`:** Vista principal con estado inicial, filtros de fecha, métricas y visor.
- **`src/views/cuentas/componentes/PanelOperacionesCuenta.jsx`:** Offcanvas lateral dividido en 2 etapas sincronizadas.
- **`src/views/cuentas/componentes/TablaSeleccionCuenta.jsx`:** Tabla de búsqueda de cuentas con selección exclusiva por doble clic y prevención de selección de texto.
- **`src/views/cuentas/componentes/FormularioMovimientoCuenta.jsx`:** Formulario de registro con select genérico, alerta de sobregiro y validación de voucher numérico.
- **`src/views/cuentas/componentes/TablaMovimientosCuenta.jsx`:** Tabla de transacciones con visualización de naturaleza, badges de estado y acciones (anular e imprimir).
- **`src/views/cuentas/componentes/ModalAnularMovimiento.jsx`:** Modal de anulación con motivo obligatorio.
- **`src/views/cuentas/componentes/TicketMovimientoCuenta.jsx`:** Modal de impresión de ticket térmico monocromo de 80mm.

### 4.5. Enrutamiento
- **`src/routes.js`:** Registro de rutas `/cuentas/operaciones` y alias `/remesas/cuentas-empresa`.

---

## 5. Decisiones Técnicas y Funcionales Clave

1. **Selección por Doble Clic:** Se priorizó el doble clic explícito (`onDoubleClick`) sobre el clic simple para evitar errores humanos al navegar entre cuentas de saldos elevados.
2. **Re-montaje de Formulario con `key`:** El uso de `key={cuentaSeleccionada?.id_cuenta_empresa}` en React elimina la necesidad de múltiples hooks de reseteo manual (`useEffect`), asegurando que cada cuenta inicie en blanco de forma determinista.
3. **Validación Numérica en Dos Capas:** Se valida en la pulsación de teclas (`onChange` con regex parcial) para feedback inmediato y en la función de guardado (`handleSubmit`) para evitar inyecciones por copiado/pegado o automatismos.
4. **Almacenamiento Monetario Defensivo:** Todo cálculo conserva 2 decimales (`toFixed(2)`) y coerción previa con `Number()` o `parseFloat()`, respetando las directrices de precisión de `GEMINI.md`.

---

## 6. Comparación: Plan Original vs. Implementación Real

| Componente / Aspecto | Plan Inicial Propuesto | Lo Desarrollado en la Práctica | Diferencias / Justificación |
| :--- | :--- | :--- | :--- |
| **Selección de Cuenta** | Clic simple en fila | Doble clic estricto (`onDoubleClick`) | Solicitud explícita del usuario para evitar selecciones accidentales. |
| **Validación de Voucher** | Alfanumérico libre (`VARCHAR(50)`) | Solo dígitos numéricos (`0-9`) | Requisito de negocio para estandarizar conciliación bancaria. |
| **Control de Sobregiro** | Notificación simple | Advertencia visual destacada (`CAlert`) con cálculo del saldo negativo resultante | Mayor claridad para el operador antes de confirmar el egreso. |
| **Impresión de Ticket** | Opcional no planificado inicialmente | Implementado como Ticket Térmico de 80mm | Facilita entrega de comprobantes físicos en ventanilla. |
| **Reversión de Saldos** | Trigger o procedimiento | Procedimiento transaccional atómico `sp_anular_movimiento_cuenta_empresa` | Garantiza consistencia atómica entre tabla de movimientos y saldos diarios. |

---

## 7. Pruebas Realizadas y Resultados

- **Linter (ESLint):** `npx eslint src/views/cuentas/ src/utils/validaciones.js` -> **0 errores, 0 warnings**.
- **Bundle y Compilación (Vite):** `npm run build` -> **Compilación exitosa en 4.17s**.
- **Verificación en Ejecución (Vite Dev Server):**
  - Servidor Vite en ejecución activa sin interrupciones.
  - Apertura del drawer lateral y búsqueda reactiva de cuentas verificada.
  - Validación de bloqueo de letras en el input de voucher comprobada.
  - Disparo de selección de cuenta únicamente con doble clic verificado.

---

## 8. Limitaciones y Tareas Pendientes

- **Paginación en Servidor:** Actualmente la tabla del visor carga todos los movimientos de la fecha seleccionada; si el volumen diario supera 500 operaciones por cuenta, convendrá añadir paginación por cursor en el SP.
- **Exportación Excel/PDF Masiva:** Se cuenta con impresión térmica individual; queda como mejora futura un reporte exportable en Excel de la jornada bancaria de la cuenta.
- **Permisos Granulares:** Validar a futuro asignaciones temporales por horario o turnos de asociados específicos si la empresa expande su personal.
