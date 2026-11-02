# Módulo: Cuentas Bancarias de la Empresa (Asociados)

**Estado:** Operativo  
**Ruta Frontend:** `/cuentas`  
**Vistas y Componentes:** [`CuentasAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/configuracion/CuentasAdmin.jsx)  
**Servicio Principal:** [`src/services/cuentasEmpresaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/cuentasEmpresaService.js)  
**Tablas BD:** `cuentas_empresa`, `saldos_cuenta_empresa`, `transacciones_cuenta_empresa`, `asignacion_cuenta_empleado`

---

## 1. Propósito y Alcance

Administrar el catálogo de cuentas bancarias corporativas pertenecientes a la empresa, mantener el saldo en tiempo real de cada una de ellas, gestionar la asignación de cuentas a empleados responsables ("Asociados") y dar soporte para la liquidación o recepción de fondos multicanal.

---

## 2. Arquitectura de Cuentas y Saldos

A diferencia de las cajas físicas de sucursal, las cuentas bancarias de la empresa operan bajo una lógica continua:

```mermaid
graph LR
    CE[cuentas_empresa<br/>saldo_actual permanente] -->|Operación diaria| TCE[transacciones_cuenta_empresa]
    TCE -->|Cálculo automático 1ra transacción| SCE[saldos_cuenta_empresa<br/>saldo_inicial & saldo_final diario]
    CE -->|Asignación N:1| ACE[asignacion_cuenta_empleado<br/>Operador habilitado]
```

1. **Operación Continua 24/7:** No requieren un evento manual de "Apertura de Turno" para poder recibir abonos o realizar transferencias.
2. **Autodetección de Saldo Inicial:** Cuando se produce la primera transacción del día para una cuenta, el sistema verifica la existencia del registro en `saldos_cuenta_empresa` para la fecha actual; si no existe, lo crea con `saldo_inicial = saldo_actual` antes de computar el débito o crédito.
3. **Permisividad de Sobregiro:** Las cuentas admiten saldo negativo, reflejando sobregiros comerciales o líneas de crédito bancarias sin bloquear la operativa del cajero.

---

## 3. Asignación de Cuentas por Empleado

Para salvaguardar la seguridad operativa:
- Se implementó la tabla `asignacion_cuenta_empleado`.
- Los cajeros u operadores regulares **únicamente pueden visualizar y seleccionar** aquellas cuentas de empresa que tengan formalmente asignadas en estado `'ACTIVO'`.
- Los administradores y supervisores pueden consultar y operar cualquier cuenta de la empresa.

---

## 4. Funciones RPC y Procedimientos Almacenados

| Función / Procedimiento | Descripción |
| :--- | :--- |
| `fn_listar_cuentas_empresa` | Obtiene el catálogo completo de cuentas de la empresa (incluye `banco_logo_url`). |
| `fn_listar_cuentas_empresa_por_banco` | Lista las cuentas activas de un banco específico (incluye `banco_logo_url`). |
| `fn_listar_cuentas_empresa_por_banco_saldo` | Lista las cuentas de un banco específico incluyendo su `saldo_actual` en tiempo real y `banco_logo_url`. |
| `fn_listar_cuentas_empresa_por_empleado` | Filtra las cuentas disponibles respetando las asignaciones del empleado autenticado (incluye `banco_logo_url`). |
| `fn_crear_cuenta_empresa` | Registra una nueva cuenta bancaria corporativa. |
| `fn_actualizar_cuenta_empresa` | Modifica datos maestros (CCI, alias, banco, número de cuenta, estado). |
| `fn_asignar_cuenta_empleado` | Asigna o revoca el acceso de un empleado a una cuenta corporativa determinada. |
| `sp_listar_tipos_transaccion_empresa` | Obtiene los tipos de transacción configurados con `modo_cuenta IN ('EMPRESA', 'AMBOS')`. |
| `sp_registrar_movimiento_cuenta_empresa` | Registra ingresos/egresos continuos (24/7) en cuenta empresa, actualizando `saldo_actual` y saldo diario. |
| `sp_listar_movimientos_cuenta_empresa` | Lista las transacciones detalladas de una cuenta empresa filtradas por fecha (hoy o histórica). |
| `sp_anular_movimiento_cuenta_empresa` | Anula una transacción activa por Supervisor/Admin revirtiendo el saldo en la cuenta empresa. |


---

## 5. Submódulo Operativo: Movimientos de Cuenta Empresa (Operaciones Cuentas/Empresa)

### 5.1. Propósito y Flujo General
Permitir a los operadores autorizados y administradores registrar y consultar movimientos financieros (ingresos, egresos, transferencias) sobre las cuentas bancarias corporativas asignadas, manteniendo la trazabilidad histórica e inmutabilidad de cada transacción.

### 5.2. Componentes de la Interfaz (UI/UX)
- **Vista Principal (Viewer):**
  - Botón superior para invocar el panel lateral: **"Seleccionar Cuenta"** (abre Offcanvas/Sidebar).
  - Indicador de la cuenta actualmente seleccionada (Banco, Número de Cuenta, Moneda, Saldo Actual, Empleado asignado).
  - Tabla de movimientos históricos de la cuenta seleccionada (Fecha/Hora, Tipo de Transacción, Naturaleza, Nro. Operación, Ingreso, Egreso, Saldo resultante, Observación, Registrado por).
- **Panel Lateral (Sidebar / COffcanvas - Dividido en 2 secciones):**
  - **Parte 1 (Selector de Cuenta):** Pequeña tabla con las cuentas empresa activas (`nombre_empleado`, `nro_cuenta`, `banco`, `saldo_actual`) con buscador integrado. Selección mediante **doble clic** en la fila.
  - **Parte 2 (Formulario de Registro de Movimiento):**
    - Desplegable genérico (`SelectGenerico`) con tipos de transacción filtrados por `modo_cuenta = 'EMPRESA'` (o `'AMBOS'`).
    - Campo de Monto (en S/. o moneda de la cuenta).
    - Campo de Observaciones.
    - Botón de confirmación / guardado.

### 5.3. Reglas de Negocio Confirmadas
- **RN-MCE-01 (Aislamiento de Saldos y Operación 24/7):**
  - Los movimientos registrados en este módulo afectan **única y exclusivamente** el saldo de la cuenta empresa (`cuentas_empresa.saldo_actual` y `saldos_cuenta_empresa`).
  - No requieren que el usuario tenga un turno de caja física abierto en su sucursal (`cajas.estado = 'ABIERTA'`).
  - No impactan el efectivo de ventanilla ni generan registros en `movimientos_caja`.
  - Operatividad continua 24/7 permitiendo registrar transacciones en cualquier momento.

- **RN-MCE-02 (Captura de Nro. de Operación Opcional):**
  - El campo `nro_operacion` (voucher bancario) es **opcional**. Permite registrar operaciones con voucher para conciliación o dejarlo en blanco en caso de ajustes internos o movimientos administrativos sin comprobante bancario.
  - Si se ingresa un `nro_operacion`, se valida que no esté duplicado para la misma cuenta en transacciones activas.

- **RN-MCE-03 (Actores y Permisos según Asignación):**
  - **Administradores y Supervisores (`ADMIN`, `SUPERVISOR`):** Tienen visibilidad total de todas las cuentas corporativas activas de la empresa y pueden consultar movimientos y registrarlos sobre cualquiera de ellas.
  - **Operadores / Cajeros regulares:** Solo visualizan en el panel selector y pueden operar aquellas cuentas bancarias que tengan formalmente asignadas en la tabla `asignacion_cuenta_empleado` en estado `'ACTIVO'`.

- **RN-MCE-04 (Manejo de Divisa Adaptable):**
  - El formulario adapta el símbolo y validación de divisa a la moneda de la cuenta empresa seleccionada (`PEN` muestra `S/.`, `USD` muestra `$`).
  - No requiere conversión manual ni tipo de cambio si el movimiento es en la misma divisa de la cuenta.

- **RN-MCE-05 (Permisividad de Sobregiro con Advertencia):**
  - Las cuentas corporativas admiten sobregiro comercial (saldo negativo).
  - Si un movimiento de tipo `'EGRESO'` supera el `saldo_actual` disponible, la interfaz muestra un cuadro de advertencia y confirmación antes de proceder con el guardado, sin llegar a bloquear la operativa.

- **RN-MCE-06 (Filtro Temporal en el Visor - Fecha Diaria):**
  - La tabla principal muestra por defecto los movimientos de la fecha actual (`getFechaActualLima()`).
  - Cuenta con un selector de fecha (`<input type="date">`) para auditar días pasados, restringido exclusivamente a roles `ADMIN` y `SUPERVISOR`. Los operadores regulares solo tienen acceso a los movimientos del día en curso.

- **RN-MCE-07 (Anulación e Inmutabilidad con Reversión Automática):**
  - Prohibido el borrado físico (`DELETE`).
  - Solo los usuarios con rol `ADMIN` o `SUPERVISOR` tienen autorización para anular transacciones.
  - La anulación exige ingresar un **motivo de anulación obligatorio** (mínimo 10 caracteres).
  - Al anularse, el registro cambia a estado `'ANULADO'` y el sistema revierte automáticamente el impacto en `cuentas_empresa.saldo_actual` y `saldos_cuenta_empresa` (si fue un EGRESO, se reintegra al saldo; si fue un INGRESO, se descuenta).

- **RN-MCE-08 (Ruta y Menú Frontend):**
  - La vista operativa se montará en la ruta: `/cuentas/operaciones`.
  - Etiqueta de navegación: `"Operaciones Cuentas/Empresa"`.
  - Pertenece al módulo funcional de Cuentas Empresa (`Cuentas`), manteniendo separada la pantalla de Catálogo/Configuración (`/cuentas`) de la pantalla de Operaciones/Movimientos diarios (`/cuentas/operaciones`).

- **RN-MCE-09 (Flujo de Interacción en Sidebar y Visor):**
  - **Doble clic en fila de cuenta:** Al hacer doble clic exclusivamente (`onDoubleClick`) sobre una cuenta en la tabla del panel lateral (Parte 1), la cuenta queda seleccionada de inmediato tanto en el formulario de registro (Parte 2) como en el visor principal de fondo. Se desactiva la selección por clic simple para prevenir cambios accidentales y se previene la selección de texto no deseada (`user-select-none`).
  - **Guardado exitoso:** Al completar el registro del movimiento de forma correcta, el sidebar (offcanvas) se cierra de forma automática y el visor principal refresca sus datos mostrando el nuevo saldo y el movimiento recién registrado.

- **RN-MCE-10 (Estado Inicial de la Pantalla):**
  - Al ingresar a la vista, inicia en un estado vacío informativo (*"Seleccione una cuenta bancaria para operar"* o *"Ninguna cuenta seleccionada"*).
  - Presenta un botón destacado en el encabezado (*"Seleccionar Cuenta"*) que abre el panel lateral (offcanvas) con el catálogo y formulario.

- **RN-MCE-11 (Determinación Automática de Naturaleza - Ingreso/Egreso):**
  - El selector genérico (`SelectGenerico`) lista los tipos de transacción activos que cumplan `modo_cuenta IN ('EMPRESA', 'AMBOS')`.
  - Al seleccionar un tipo de transacción, la interfaz hereda automáticamente su valor de `naturaleza` (`'INGRESO'` o `'EGRESO'`) y muestra un distintivo visual (badge verde para `INGRESO`, badge rojo para `EGRESO`), evitando errores humanos de selección.

- **RN-MCE-12 (Emisión de Constancia / Ticket Térmico Opcional):**
  - Tras registrar exitosamente un movimiento, la interfaz proporciona un botón opcional para imprimir un ticket térmico (constancia de movimiento de cuenta) si el operador o cliente lo requiere. No es forzoso ni bloqueante.

### 5.4. Validaciones y Restricciones Técnicas
- **Precisión Monetaria:** Montos parseados numéricamente con 2 decimales (`monto > 0`). Coerción estricta previa a envío a RPC.
- **Validación de Número de Operación:** Restringido en tiempo real y en envío exclusivamente a caracteres numéricos (dígitos `0-9`) mediante `isPartialNumeroOperacion` y `isValidNumeroOperacion` definidos en `src/utils/validaciones.js`.
- **Validación de Duplicados:** Si se indica `nro_operacion`, validar que no exista para la misma cuenta en estado `'ACTIVO'`.
- **Validación de Observación:** Campo opcional con límite de 100 caracteres.
- **Validación de Asignación:** En base de datos (RPC), rechazar transacciones si el usuario autenticado no es admin/supervisor y no tiene la cuenta asignada activamente.

### 5.5. Arquitectura de Base de Datos y Backend
1. **Procedimiento Almacenado / RPC `sp_registrar_movimiento_cuenta_empresa`:**
   - Parámetros: `p_token UUID`, `p_id_cuenta_empresa BIGINT`, `p_id_tipo_transaccion BIGINT`, `p_monto NUMERIC(12,2)`, `p_nro_operacion VARCHAR`, `p_observacion VARCHAR`.
   - Acciones:
     1. Validar token y permisos (es admin o tiene asignada la cuenta).
     2. Validar que la cuenta esté activa.
     3. Obtener `naturaleza` del tipo de transacción (`INGRESO` o `EGRESO`).
     4. Si `p_nro_operacion` no es nulo/vacío, validar unicidad en la cuenta.
     5. Asegurar/inicializar registro diario en `saldos_cuenta_empresa` para la fecha actual (autodetección de saldo inicial si es la 1ra del día).
     6. Insertar en `transacciones_cuenta_empresa` con `monto_ing` o `monto_sal` según la naturaleza.
     7. Actualizar `cuentas_empresa.saldo_actual` (+ o -) y actualizar `saldos_cuenta_empresa.saldo_final`.
     8. Devolver JSON de éxito con datos de la transacción para el visor y ticket opcional.

2. **Procedimiento Almacenado / RPC `sp_listar_movimientos_cuenta_empresa`:**
   - Parámetros: `p_token UUID`, `p_id_cuenta_empresa BIGINT`, `p_fecha DATE`.
   - Acciones:
     1. Validar token y permisos sobre la cuenta.
     2. Retornar tabla de transacciones de esa cuenta para esa fecha (ordenadas por `fecha_tran DESC`), incluyendo datos de auditoría (`nombres` de `empleados`).

3. **Procedimiento Almacenado / RPC `sp_anular_movimiento_cuenta_empresa`:**
   - Parámetros: `p_token UUID`, `p_id_transaccion_cuenta BIGINT`, `p_motivo VARCHAR`.
   - Acciones:
     1. Validar que sea rol `ADMIN` o `SUPERVISOR`.
     2. Validar que el registro esté `'ACTIVO'`.
     3. Revertir el saldo en `cuentas_empresa` y en `saldos_cuenta_empresa`.
     4. Cambiar estado a `'ANULADO'`, registrar `updated_by` y motivo en `observacion`.

### 5.6. Estructura de Componentes Frontend (`src/views/cuentas/`)
- [`src/views/cuentas/OperacionesCuentas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/cuentas/OperacionesCuentas.jsx): Vista principal que coordina la cabecera, visor y control del panel lateral.
- [`src/views/cuentas/componentes/TablaMovimientosCuenta.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/cuentas/componentes/TablaMovimientosCuenta.jsx): Tabla del visor que lista los movimientos del día con badge de naturaleza, montos diferenciados, estados y botón de anular (para supervisor/admin) e imprimir constancia.
- [`src/views/cuentas/componentes/PanelOperacionesCuenta.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/cuentas/componentes/PanelOperacionesCuenta.jsx): `COffcanvas` lateral dividido en dos partes.
- [`src/views/cuentas/componentes/TablaSeleccionCuenta.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/cuentas/componentes/TablaSeleccionCuenta.jsx): Parte 1 del sidebar con catálogo de cuentas activas, buscador local y evento `onDoubleClick`.
- [`src/views/cuentas/componentes/FormularioMovimientoCuenta.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/cuentas/componentes/FormularioMovimientoCuenta.jsx): Parte 2 del sidebar con `SelectGenerico` de tipos de transacción, monto en divisa de la cuenta, nro. de operación opcional, observaciones y alerta de sobregiro.
- [`src/views/cuentas/componentes/ModalAnularMovimiento.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/cuentas/componentes/ModalAnularMovimiento.jsx): Modal para capturar motivo obligatorio de anulación (mínimo 10 caracteres) y ejecutar la reversión de saldo.
- [`src/views/cuentas/componentes/TicketMovimientoCuenta.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/cuentas/componentes/TicketMovimientoCuenta.jsx): Constancia térmica para impresión en 80mm tras registrar la transacción.
- [`src/services/cuentasEmpresaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/cuentasEmpresaService.js): Métodos para invocar las funciones RPC en Supabase.
- [`src/routes.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/routes.js): Rutas `/cuentas/operaciones` y `/remesas/cuentas-empresa` vinculadas al componente.

---

### 5.7. Documentación de la Solución Real Implementada

#### 1. Objetivo y Alcance
Proveer un módulo interactivo para administrar de manera ágil los movimientos diarios (ingresos y egresos) sobre las cuentas bancarias corporativas asignadas a los empleados ("Asociados"), permitiendo la operación 24/7 sin interferir con la caja física de las sucursales y brindando un visor detallado de transacciones con soporte de comprobante térmico opcional.

#### 2. Reglas de Negocio Acordadas
- **RN-MCE-01 (Aislamiento de Caja):** Las operaciones de cuentas empresa no tocan el efectivo ni generan filas en `movimientos_caja`.
- **RN-MCE-02 (Voucher Opcional):** El número de operación es opcional (permite ajustes internos), pero si se ingresa se valida unicidad en la cuenta.
- **RN-MCE-03 (Permisos por Asignación):** Admin y Supervisor ven y operan todas las cuentas; operadores regulares solo ven y operan sus cuentas formalmente asignadas.
- **RN-MCE-04 (Divisa Adaptable):** El formulario y el visor adoptan dinámicamente el símbolo de la moneda de la cuenta (`S/.` o `$`).
- **RN-MCE-05 (Sobregiro Comercial):** Se permite operar con saldo negativo, emitiendo una advertencia de confirmación al usuario antes del guardado si un egreso supera el saldo actual.
- **RN-MCE-06 (Filtro Diario):** Visor con movimientos del día en curso por defecto; consulta histórica reservada para Admin/Supervisor.
- **RN-MCE-07 (Inmutabilidad y Anulación):** Prohibido el borrado físico (`DELETE`). Anulación con motivo obligatorio (mínimo 10 caracteres) reservada para Admin/Supervisor con reversión automática de saldo.
- **RN-MCE-08 (Ruta):** Montado en `/cuentas/operaciones` bajo la sección Cuentas Empresa.
- **RN-MCE-09 (Flujo Sidebar):** Doble clic en la tabla de cuentas selecciona la cuenta en el formulario y visor; guardado exitoso cierra automáticamente el panel y refresca datos.
- **RN-MCE-10 (Estado Inicial):** Pantalla arranca con estado vacío informativo invitando a seleccionar cuenta con botón superior destacado.
- **RN-MCE-11 (Naturaleza Automática):** El select genérico hereda automáticamente `INGRESO` o `EGRESO` según `tipos_transaccion.naturaleza` mostrando distintivo visual.
- **RN-MCE-12 (Ticket Opcional):** Emisión de constancia térmica opcional al guardar la transacción.

#### 3. Casuísticas Identificadas y Casos Límite
- **Caso 1: Primera transacción del día en una cuenta:** La cuenta no tiene registro en `saldos_cuenta_empresa` para la fecha actual. Solución: la RPC autodetecta la ausencia y crea el registro con `saldo_inicial = saldo_actual` antes de computar el movimiento.
- **Caso 2: Egreso mayor al saldo disponible (Sobregiro):** La cuenta queda con saldo negativo. Solución: Se permite la operación pero el formulario muestra una alerta de advertencia en color ámbar informando el saldo resultante antes del guardado.
- **Caso 3: Intento de ingresar un voucher bancario ya registrado:** El operador ingresa un `nro_operacion` existente en la misma cuenta. Solución: La RPC valida y rechaza la transacción con excepción clara (`RAISE EXCEPTION`), evitando duplicaciones de voucher.
- **Caso 4: Operador sin asignación activa intenta operar cuenta ajena:** Solución: La RPC verifica `asignacion_cuenta_empleado`; si el usuario no es Admin/Supervisor y no está asignado, aborta con error de permisos.
- **Caso 5: Anulación de movimiento:** Supervisor anula una transacción. Solución: El sistema revierte el saldo exacto en `cuentas_empresa.saldo_actual` y en `saldos_cuenta_empresa.saldo_final`, marca `estado = 'ANULADO'` e inserta el motivo en `observacion`.
- **Caso 6: Transacción vinculada a remesa:** Si una transacción proviene del pago de una remesa (`id_remesa IS NOT NULL`), se bloquea su anulación desde esta vista para obligar a gestionarla desde el módulo de remesas.

#### 4. Cambios Realizados
- **Base de Datos:** Creado [`src/database/sp_operaciones_cuentas_empresa.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/sp_operaciones_cuentas_empresa.sql) con las 4 funciones RPC (`sp_listar_tipos_transaccion_empresa`, `sp_registrar_movimiento_cuenta_empresa`, `sp_listar_movimientos_cuenta_empresa`, `sp_anular_movimiento_cuenta_empresa`).
- **Servicios Frontend:** Métodos agregados en [`src/services/cuentasEmpresaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/cuentasEmpresaService.js).
- **Vistas y Componentes UI:** Creado el directorio `src/views/cuentas/` con 6 componentes modulares.
- **Enrutamiento:** Conexión de `/cuentas/operaciones` y `/remesas/cuentas-empresa` en [`src/routes.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/routes.js).

#### 5. Decisiones Técnicas y Funcionales
- **Separación Catálogo vs Operaciones:** Se mantuvo `/cuentas` para la configuración/asignación de cuentas y `/cuentas/operaciones` para el registro operativo diario.
- **Remonte limpio mediante `key`:** El formulario en el panel lateral utiliza `key={cuentaSeleccionada?.id_cuenta_empresa}` para resetear su estado automáticamente al cambiar de cuenta sin recurrir a efectos síncronos.
- **Impresión térmica directa:** Se implementó una ventana de impresión estilizada para ticket de 80mm sin dependencias pesadas adicionales.

#### 6. Comparación del Plan vs Desarrollado
- Todo lo planificado en las Fases 1 a 4 fue implementado fielmente según las especificaciones. No hubo desviaciones respecto a los requerimientos aprobados.

#### 7. Pruebas Realizadas y Resultados
- **ESLint Validation:** Ejecutado `npx eslint src/views/cuentas/ src/services/cuentasEmpresaService.js src/routes.js` con **0 errores y 0 advertencias (código de salida 0)**.
- **Vite Build Validation:** Ejecutado `npm run build`, completando exitosamente el bundling en **14.92s** con generación del chunk `OperacionesCuentas-JREb5dEj.js (30.33 kB)`.

#### 8. Limitaciones y Tareas Pendientes
- Ejecutar el script SQL [`sp_operaciones_cuentas_empresa.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/sp_operaciones_cuentas_empresa.sql) en la consola o migrador de Supabase para activar los nuevos SPs en la base de datos de producción.
- Agregar en la tabla `menu_opciones` la ruta `/cuentas/operaciones` en caso de requerir un enlace específico en el sidebar para perfiles no administradores.

---

## 6. Visualización de Logotipos Bancarios en Catálogo de Cuentas Empresa

### 6.1. Propósito y Alcance
Mejorar la identificación visual y ergonomía en la administración de cuentas bancarias corporativas ([`CuentasAdmin.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/configuracion/CuentasAdmin.jsx)), integrando el logotipo de la entidad financiera directamente junto al nombre abreviado del banco en la columna **Banco** del DataTable principal.

### 6.2. Reglas de Negocio y Presentación Acordadas
- **RN-CA-LOGO-01 (Formato Visual Compacto):** El logotipo se presenta en forma circular (`shape="circle"`, tamaño `28px`) alineado a la izquierda de la abreviatura del banco en negrita (`fw-semibold`).
- **RN-CA-LOGO-02 (Compatibilidad de Búsqueda y Exportación):** El selector de ordenamiento, búsqueda reactiva y exportación de `DataTableGenerico` se mantiene vinculado estrictamente a `row.banco_abreviatura`, garantizando exportaciones limpias a Excel/PDF/CSV sin artefactos HTML.
- **RN-CA-LOGO-03 (Resiliencia y Multicapa de Fallback):**
  1. Si la RPC de base de datos entrega `banco_logo_url`, se utiliza como fuente prioritaria.
  2. Si `banco_logo_url` es nulo o la migración está en proceso, se realiza un cruce en memoria con el catálogo de bancos cargado en el componente (`bancos.find(b => b.id_banco === row.id_banco)?.logo_url`).
  3. Si no existe URL física o falla la red, el componente estándar [`LogoEntidad`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/LogoEntidad.jsx) recurre automáticamente a los presets vectoriales SVG locales (BCP, BBVA, Interbank, Scotiabank, Banco de la Nación, BanBif, Pichincha, MiBanco) con 0ms de latencia.
  4. En última instancia, genera un avatar circular con iniciales sobre fondo determinista balanceado.

### 6.3. Cambios Implementados
- **Base de Datos:**
  - Creado el script de migración [`src/database/actualizar_fn_cuentas_empresa_logo.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/actualizar_fn_cuentas_empresa_logo.sql) actualizando `fn_listar_cuentas_empresa`, `fn_listar_cuentas_empresa_por_banco`, `fn_listar_cuentas_empresa_por_banco_saldo` y `fn_listar_cuentas_empresa_por_empleado` para retornar `b.logo_url AS banco_logo_url`.
  - Actualizado el archivo maestro [`src/database/funciones_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/funciones_remesas.sql).
- **Frontend:**
  - Modificado [`src/views/configuracion/CuentasAdmin.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/configuracion/CuentasAdmin.jsx):
    - Importación de `LogoEntidad`.
    - Definición de celda personalizada en la columna `Banco` con renderizado flexible y seguro de `LogoEntidad`.

### 6.4. Tareas Pendientes
- Ejecutar el script SQL [`src/database/actualizar_fn_cuentas_empresa_logo.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/actualizar_fn_cuentas_empresa_logo.sql) en el SQL Editor de Supabase.

---

## 7. Modernización UI y Optimización de Modo Oscuro en Operaciones Cuentas/Empresa (2026-10-30 23:42)

### 7.1. Propósito y Alcance
Resolver las discrepancias visuales en modo oscuro reportadas en la vista `/cuentas/operaciones` y su panel lateral de transacciones, reemplazando componentes de renderizado manual por los componentes transversales estandarizados del proyecto: [`CardGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/CardGenerico.jsx), [`DataTableGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/DataTableGenerico.jsx), [`FilaExpandibleGenerica`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/FilaExpandibleGenerica.jsx) y [`SelectGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/SelectGenerico.jsx).

### 7.2. Diagnóstico y Problemas Resueltos
1. **Recuadro Blanco en Paso 2 (`FormularioMovimientoCuenta.jsx`):** El estado inicial sin cuenta seleccionada usaba `<div className="bg-light ...">`, generando un bloque blanco brillante e ilegible en tema oscuro. Se reemplazó por `<CardGenerico className="text-center py-4 border-dashed bg-body-secondary">`.
2. **Encabezados Blanqueados en Paso 1 (`TablaSeleccionCuenta.jsx`):** `<CTableHead color="light">` forzaba fondo blanco en modo oscuro. Se eliminó `color="light"`, se adaptó el buscador con `bg-body-secondary` e integró [`LogoEntidad`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/LogoEntidad.jsx) para bancos.
3. **Encabezados del Offcanvas (`PanelOperacionesCuenta.jsx`):** Sustitución de `text-dark` y `bg-light text-dark` por `text-body` y `bg-body-secondary text-body border`.
4. **Tabla de Movimientos Principal (`TablaMovimientosCuenta.jsx`):**
   - Reemplazada la tabla `CTable` manual estática por [`DataTableGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/DataTableGenerico.jsx).
   - Integración de buscador en tiempo real (`buscador={true}`) y exportación CSV (`exportar={true}`).
   - Integración de [`FilaExpandibleGenerica`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/FilaExpandibleGenerica.jsx) con desglose exhaustivo: Datos técnicos de la transacción, cuenta origen/destino, voucher, usuario auditor y desglose de observaciones completas.
5. **Visor Base (`OperacionesCuentas.jsx`):** Reemplazo de `CCard` por `CardGenerico`, uso de `bg-transparent border-bottom` en cabecera y `bg-body-secondary` en la ficha resumen del saldo activo.
6. **Modales de Auditoría y Comprobantes:**
   - [`ModalAnularMovimiento.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/cuentas/componentes/ModalAnularMovimiento.jsx): Transición a `bg-body-secondary` y `text-body`.
   - [`TicketMovimientoCuenta.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/cuentas/componentes/TicketMovimientoCuenta.jsx): Cuerpo del modal actualizado a `bg-body-secondary` preservando el comprobante térmico blanco nítido.

### 7.3. Archivos Modificados
- [`src/views/cuentas/OperacionesCuentas.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/cuentas/OperacionesCuentas.jsx)
- [`src/views/cuentas/componentes/PanelOperacionesCuenta.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/cuentas/componentes/PanelOperacionesCuenta.jsx)
- [`src/views/cuentas/componentes/TablaSeleccionCuenta.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/cuentas/componentes/TablaSeleccionCuenta.jsx)
- [`src/views/cuentas/componentes/FormularioMovimientoCuenta.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/cuentas/componentes/FormularioMovimientoCuenta.jsx)
- [`src/views/cuentas/componentes/TablaMovimientosCuenta.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/cuentas/componentes/TablaMovimientosCuenta.jsx)
- [`src/views/cuentas/componentes/ModalAnularMovimiento.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/cuentas/componentes/ModalAnularMovimiento.jsx)
- [`src/views/cuentas/componentes/TicketMovimientoCuenta.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/cuentas/componentes/TicketMovimientoCuenta.jsx)






