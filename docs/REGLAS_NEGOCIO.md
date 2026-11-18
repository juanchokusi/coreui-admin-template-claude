# Reglas de Negocio Generales y Transversales

Este documento compila las directrices, restricciones lógicas y reglas financieras aplicables a todo el sistema. Su cumplimiento es obligatorio en cualquier desarrollo o modificación tanto en el frontend como en el backend.

---

## 1. Reglas Financieras y Monetarias

### RN-FIN-01: Precisión Monetaria Estricta
- **Prohibido** el uso de operaciones nativas desprotegidas de punto flotante en JavaScript (ej. `0.1 + 0.2`).
- Todos los cálculos monetarios deben preservar **2 decimales exactos**.
- Toda columna monetaria en la base de datos se tipifica como `numeric(12,2)`.
- El frontend debe utilizar coerción numérica explícita y formateadores centralizados antes de enviar valores a los procedimientos almacenados.

### RN-FIN-02: Soporte Multi-Divisa (PEN / USD)
- El sistema soporta operaciones en **Soles (PEN)** y **Dólares Americanos (USD)**.
- En cualquier operación cruzada (ej. cobro en Soles de una remesa pactada en Dólares), es obligatorio registrar el **tipo de cambio pactado** en el instante exacto de la transacción.
- Se preserva el valor de la divisa original y la tasa de conversión en la cabecera de la remesa (`moneda_pago`, `tipo_cambio`).

### RN-FIN-03: Tarifas, Comisiones y Otros Gastos
- Toda remesa registra un monto neto (`monto`), una comisión del servicio (`comision`) y cargos bancarios/plazas opcionales (`otros_gastos`).
- El cobro al remitente en sucursal origen es la suma: `Monto Total = monto + comision + otros_gastos`.

---

## 2. Inmutabilidad, Trazabilidad y Auditoría

### RN-AUD-01: Prohibición de Borrado Físico (NO DELETE)
- Ninguna tabla transaccional o financiera (`remesas`, `movimientos_caja`, `transacciones_cuenta_empresa`, `transacciones_agente`, `comprobantes`) permite borrado físico (`DELETE`).
- Cualquier rectificación debe realizarse mediante **cambio de estado lógico** (ej. `'ANULADO'`) o mediante la emisión de un **contra-asiento contable**.

### RN-AUD-02: Campos de Auditoría Obligatorios
- Toda tabla transaccional incorpora los campos:
  - `created_by` (ID de empleado que crea el registro).
  - `created_at` (Timestamp automático de creación).
  - `updated_by` (ID de empleado que modifica el registro).
  - `updated_at` (Timestamp automático actualizado vía trigger `fn_set_updated_at()`).
- Las anulaciones exigen registrar: usuario responsable, motivo de anulación, timestamp y número de operación afectado.

---

## 3. Canales de Operación y Aislamiento de Saldos

### RN-AIS-01: Aislamiento de Caja Física
- La caja física del cajero/operador solo registra transacciones en **efectivo físico**.
- Las operaciones liquidadas a través de cuentas bancarias de la empresa o billeteras digitales **no deben impactar la caja física** ni generar filas en `movimientos_caja`.

### RN-AIS-02: Cuentas Corporativas ("Desde Asociado") y Operatividad 24/7
- Las cuentas bancarias de la empresa (`cuentas_empresa`) operan de forma continua 24/7 y no dependen de la apertura o cierre de la caja física diaria.
- **Permisividad de Sobregiro:** Las cuentas de empresa permiten operar con saldo negativo (sobregiro comercial). El sistema no bloquea un egreso si el monto supera el saldo disponible.
- **Detección Automática de Saldo Inicial:** Al registrar la primera transacción del día para una cuenta de empresa, el sistema genera automáticamente el registro en `saldos_cuenta_empresa` fijando el `saldo_inicial = saldo_actual` antes del movimiento.

### RN-AIS-03: Restricción de Cuentas por Operador
- Un empleado regular solo puede visualizar y operar aquellas cuentas bancarias corporativas que tenga formalmente asignadas en `asignacion_cuenta_empleado` en estado `'ACTIVO'`.
- Los usuarios con rol `ADMIN`, `SUPERVISOR` o con `id_sucursal = 0` tienen acceso global a todas las cuentas de la empresa.

### RN-AIS-04: Control Anti-Duplicados Bancario
- En pagos o cobros mediante cuentas bancarias corporativas, es obligatorio capturar el `nro_operacion` emitido por el banco.
- El sistema valida de manera estricta que dicho `nro_operacion` no se encuentre registrado previamente en la misma cuenta de empresa en estado activo.

### RN-AIS-05: Cuentas de Agentes Bancarios Corresponsales
- **Modelo de Turnos con Doble Saldo:** Cada agente opera bajo un turno (`turnos_agente`) que controla simultáneamente dos saldos: `saldo_cuenta` (saldo bancario virtual en el POS) y `saldo_efectivo` (fondo de efectivo físico propio del agente en gaveta).
- **Fondo de Efectivo Autónomo:** El efectivo del agente es independiente de la caja física general de la sucursal (no genera filas en `movimientos_caja`).
- **Doble Impacto Transaccional:**
  - Depósitos y pagos de servicios: ingresa efectivo a la gaveta (`+ Efectivo`) y debita de la cuenta del banco (`- Cuenta`).
  - Retiros: abona a la cuenta del banco (`+ Cuenta`) y entrega efectivo al cliente (`- Efectivo`).
  - Ajustes/Comisiones: impactan únicamente el saldo indicado en `impacto_saldo` de `tipos_transaccion`.
- **Apertura y Cierre Integrados:** La interfaz permite aperturar el turno (ingresando saldos iniciales de cuenta y efectivo) y realizar el arqueo de cierre.
- **Seguridad y Auditoría:** Admite saldo negativo con advertencia; las anulaciones son exclusivas de `ADMIN`/`SUPERVISOR` y revierten automáticamente ambos saldos.
- **Aislamiento Estricto por Empresa (2026-10-31 07:58:00-05:00):** El catálogo y listado de agentes bancarios (`sp_listar_agentes_bancarios`) extrae la empresa activa del token de sesión (`fn_validar_token`) y aplica filtro mandatorio `WHERE a.id_empresa = v_empresa` y en sucursales vinculadas (`AND s.id_empresa = v_empresa`), garantizando que cada empresa visualice y opere exclusivamente sus propios agentes corresponsales.
- **Cálculo Dinámico de Movimientos de Agente (2026-10-31 08:16:00-05:00):** La consulta de movimientos (`sp_listar_movimientos_agente`) desacopla su proyección de columnas físicas desnormalizadas en `transacciones_agente`, calculando en tiempo de ejecución las 4 métricas de doble impacto (`monto_cuenta_ing`, `monto_cuenta_sal`, `monto_efectivo_ing`, `monto_efectivo_sal`) a partir de `monto_ing`, `monto_sal`, `impacto_saldo` y el tipo de transacción, con filtro mandatorio por empresa (`WHERE ta.id_empresa = v_empresa`).
- **Estandarización UI en Modales de Turno (2026-10-31 08:30:00-05:00):** Los modales de apertura (`ModalAperturarTurnoAgente`) y cierre (`ModalCerrarTurnoAgente`) implementan `CardGenerico` y `LogoEntidad`, erradicando clases fijas `bg-light`/`bg-white` y asegurando legibilidad adaptativa en modo oscuro tanto en tarjetas informativas como en los prefijos de moneda (`CInputGroupText`).
- **Formateo ATM en Vivo para Saldos de Turno (2026-10-31 08:48:00-05:00):** Los inputs monetarios de saldo inicial y arqueo de agente en `ModalAperturarTurnoAgente` y `ModalCerrarTurnoAgente` aplican la máscara `formatATM` de `src/utils/validaciones.js`. La digitación formatea en tiempo real con separador de miles y 2 decimales (`S/. 1,230.00`, `S/. 45,780.25`), manteniendo el estado numérico desacoplado para envío seguro a base de datos en formato decimal puro.
- **Estandarización de Offcanvas con DataTableGenerico y Formato en Soles (2026-10-31 09:07:00-05:00):** La tabla de selección del panel lateral (`TablaSeleccionAgente`) adopta `DataTableGenerico` sin paginación (`pagination={false}`) con buscador integrado y estilo condicional de fila activa. La totalidad de montos monetarios en Soles desplegados en la consola y offcanvas utilizan `formatMoneySoles` de `src/utils/validaciones.js` (o `formatMoneyDivisa` para cuentas en USD), eliminando formateos locales desprotegidos.
- **Formateo ATM en Registro de Operaciones del Offcanvas (2026-10-31 09:15:00-05:00):** El input de captura *Monto en Soles* (`FormularioMovimientoAgente.jsx`) dentro del offcanvas incorpora `formatATM` de `src/utils/validaciones.js`. La digitación formatea en vivo desplazando centavos con separador de miles (`S/. 1,250.35`), asegurando consistencia con las reglas monetarias `RN-FIN-01` y `RN-FIN-02`.

---

## 4. Control de Caja y Arqueos

### RN-CAJ-01: Unicidad de Caja por Turno
- Cada empleado debe abrir **una caja por turno y día** asociada a su sucursal de trabajo antes de poder operar en ventanilla en efectivo.
- Una vez cerrada la caja, queda bloqueada para nuevos movimientos.

### RN-CAJ-02: Arqueo por Denominaciones y Precisión Exacta
- La apertura de caja exige el conteo físico (arqueo) detallado de billetes (200, 100, 50, 20, 10) y monedas (5, 2, 1, 0.50, 0.20, 0.10).
- Todos los cálculos se efectúan en centavos enteros para garantizar precisión exacta de 2 decimales (`RN-FIN-01`).
- El sistema compara el total arqueado contra el saldo final del turno anterior.

### RN-CAJ-03: Autorización de Descuadre por Supervisor en Apertura
- Si en la apertura existe una discrepancia (`diferencia != 0.00`), la operación queda registrada para auditoría.
- Para aperturar con diferencia respecto al cierre anterior, el sistema requiere la introducción y consumo de un **Código o PIN de Supervisor** (parámetro `p_codigo_supervisor`), impidiendo la apertura no autorizada.

### RN-CAJ-04: Arqueo Ciego y Cierre de Turno
- El cierre de caja se efectúa bajo el principio de **Arqueo Ciego**: el cajero cuenta billetes y monedas sin que la interfaz revele el saldo teórico del sistema.
- **Sin Bloqueo por Descuadre:** No se exige PIN de supervisor para cerrar con diferencia. Se permite el cierre registrando el faltante o sobrante junto con las observaciones del cajero para auditoría.
- Al cerrar la caja (`sp_cerrar_caja`), los códigos de autorización temporales activos del turno se marcan como `EXPIRADO`.

### RN-CAJ-05: Control de Cajas Huérfanas de Días Anteriores y Bloqueo Dedicado
- Si el empleado tiene una caja abierta de días anteriores (`PENDIENTE_CIERRE`):
  1. El sistema advierte de forma explícita que existe una caja abierta del día anterior.
  2. Se bloquea completamente el módulo de Caja (`/caja/cajas` y `/caja/apertura`), ocultando e inhabilitando los controles operativos (ingresos, egresos, traslados y libro diario de movimientos).
  3. La única acción permitida en el módulo es *"Realizar Arqueo y Cerrar Caja Anterior"*.
  4. El cierre se realiza de forma directa mediante Arqueo Ciego sin exigir PIN de supervisor, sellando la fecha y hora de cierre real para trazabilidad.
  5. Una vez concluido el cierre y presentado el resumen, el sistema redirige automáticamente al operador a `/caja/apertura` para habilitar el inicio de su jornada de hoy.

### RN-CAJ-06: Prohibición Estricta de Movimientos con Fecha Anterior o Posterior
- Por ningún motivo se permite registrar movimientos (ingresos, egresos o traslados de efectivo) en una caja con fecha distinta al día de hoy (`cajas.fecha_apertura::date != CURRENT_DATE`).
- Blindaje transaccional a nivel de procedimientos almacenados en PostgreSQL: `sp_registrar_movimiento_caja`, `sp_registrar_traslado_efectivo_sucursales` y `sp_registrar_traslado_efectivo_agente`.
- Si se detecta un intento de registro extemporáneo, el motor de base de datos revierte la operación y retorna un error descriptivo exigiendo el cierre respectivo del turno.

### RN-CAJ-07: Integración de Remesas Recibidas en el Día al Saldo de Caja (2026-10-28 17:06:00-05:00)
- En el módulo de Gestión de Caja (`/caja/cajas`), además del Libro Diario de Movimientos (`movimientos_caja`), se presenta en paralelo la tabla de **Remesas Recibidas en el Día** (`sp_obtener_remesas_recibidas_caja`) correspondientes al cajero titular (`creado_por = id_empleado`) en la sucursal de la caja (`id_sucursal_origen = id_sucursal`) en la fecha del turno (`fecha_creacion::date = fecha_apertura::date`).
- El `monto_total` (`monto + comision + otros_gastos`) de todas las remesas recibidas en estado distinto a `ANULADA` se suma automáticamente al indicador **Total Ingresos**, al **Saldo Físico Estimado** (`sp_obtener_resumen_caja_activa`), al selector de auditoría (`sp_listar_cajas_activas_sucursal`) y al cálculo del saldo teórico del sistema durante el **Arqueo Ciego de Cierre de Caja** (`sp_cerrar_caja`).
- Las remesas anuladas se mantienen visibles con formato tachado y etiqueta `ANULADA` por trazabilidad (`RN-AUD-01`), sin sumar al totalizador ni a los ingresos de caja.

### RN-CAJ-08: Consulta Histórica por Fecha, Resumen Mensual en COffcanvas y Sustento de Cierre (2026-10-28 20:22:00-05:00)
- **Habilitación de Consulta Histórica por Cajero:** En `/caja/cajas`, tanto los cajeros como supervisores/administradores disponen de un selector de fecha y del botón **`Cajas del Mes`** (`COffcanvas`) en la barra de operaciones junto a `+ Nuevo Ingreso` y `- Nuevo Egreso`.
- **Modo Solo Lectura en Cajas Cerradas y Fechas Pasadas:** Si el cajero ya cerró su turno del día actual o selecciona una fecha anterior, la pantalla carga la caja en modo lectura (actualizando las 4 tarjetas superiores, el Libro Diario de Movimientos y las Remesas Recibidas), deshabilitando `+ Nuevo Ingreso`, `- Nuevo Egreso`, `Cerrar Caja` y `Anular`, y manteniendo activos únicamente el Selector de Fechas y el botón del `COffcanvas`.
- **Doble Saldo en 4ta Tarjeta para Cajas Cerradas:** Cuando la caja consultada está `CERRADA`, la cuarta tarjeta superior muestra simultáneamente el **Físico Contado (Final)** y el **Saldo del Sistema**, indicando visualmente el resultado del arqueo (`Cuadrado`, `Sobrante` o `Faltante`).
- **Resumen Mensual Completo (`COffcanvas`):** Lista todos los días calendario del mes del selector de fechas (`01` al `28/29/30/31`). Los días sin turno muestran `saldo_inicial: S/ 0.00`, `saldo_final: S/ 0.00` y estado `SIN APERTURA`; el día actual con turno abierto muestra estado `ABIERTA` y su saldo en curso; los días cerrados muestran estado `CERRADA`, sus saldos y la miniatura del voucher de cierre.
- **Carga de Voucher al Terminar el Cierre:** En el resumen posterior al cierre dentro de [`ModalCierreCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/ModalCierreCaja.jsx), el operador puede adjuntar una imagen o PDF de sustento (`sp_registrar_voucher_caja`), el cual queda vinculado a `vouchers.id_caja` con trazabilidad inmutable.

### RN-CAJ-09: Bloqueo de Remesas por Caja Cerrada / Sin Apertura y Turno Único Diario (2026-10-28 21:41:00-05:00)
- **Una Sola Apertura y Cierre por Día:** Cada sucursal permite únicamente una apertura y un cierre de caja por día calendario (`sp_aperturar_caja`). Una vez cerrada la caja del día (`CERRADA_HOY`), no se puede volver a abrir turno hasta el día siguiente.
- **Bloqueo Transaccional de Remesas para Todos los Roles:** Cuando la caja de la sucursal está cerrada o aún no se ha aperturado hoy, queda estrictamente prohibido para todos los roles (`CAJERO`, `SUPERVISOR`, `ADMIN`):
  1. **Registrar** nuevas remesas simples o fraccionadas (`sp_guardar_remesa`, `sp_registrar_remesa_fraccionada`).
  2. **Editar** o **Anular** remesas (`sp_actualizar_remesa`, `sp_anular_remesa`).
  3. **Pagar / Entregar** remesas o fracciones en **TODAS las formas de pago**: Efectivo, Desde Asociado y Desde Agente (`sp_pagar_remesa_efectivo`, `sp_pagar_fraccion_remesa_efectivo`, `sp_pagar_remesa_asociado`, `sp_pagar_remesa_asociado_fraccion`, `sp_pagar_remesa_agente`, `sp_pagar_remesa_agente_fraccion`).
- **Excepción de Consulta y Documentos:** Aun con la caja cerrada, permanecen habilitadas las opciones de **Imprimir Ticket** y **Subir / Ver Voucher**.

---

## 5. Ciclo de Vida de Remesas

### RN-REM-01: Estados de la Remesa
- `REGISTRADA`: Remesa creada en sucursal origen con fondos recaudados, pendiente de cobro.
- `COBRADA_PARCIALMENTE`: Remesa configurada en fracciones donde al menos una fracción ha sido pagada y restan otras por liquidar.
- `COBRADA`: Remesa liquidada en su totalidad al beneficiario.
- `ANULADA`: Remesa cancelada por solicitud justificada del remitente o rechazo de operación (genera contra-asiento).

### RN-REM-02: Pagos Fraccionados
- Una remesa puede dividirse en múltiples fracciones (`remesas_fracciones`) a solicitud del remitente.
- Cada fracción puede pagarse en momentos distintos, por diferentes medios (efectivo, asociado o agente) y en diferentes sucursales si aplica.

### RN-REM-03: Emisión de Doble Ticket
- Al liquidar/entregar una remesa se dispara la emisión de dos comprobantes térmicos:
  1. **Ticket de Entrega (Cliente):** Constancia para el beneficiario con detalle de montos y códigos.
  2. **Ticket Control Interno (Operador):** Copia para archivo de la sucursal que incluye casillero para firma y huella digital del perceptor.

---

## 6. Autenticación, Multi-Tenant y Control de Sesión

### RN-LOG-01: Selección Previa Obligatoria de Empresa (Pre-Login)
- Antes de ingresar cualquier credencial de acceso (DNI o Código de Empleado y contraseña), el operador debe seleccionar obligatoriamente la empresa a la que pertenece en un selector interactivo.
- Las credenciales son validadas de forma estricta y exclusiva bajo el ámbito (`id_empresa`) de la empresa seleccionada.

### RN-LOG-02: Aislamiento Total Extremo (Multi-Tenant Puro y Cero-Bypass)
- Todas las entidades operativas (empleados, sucursales, cajas, cuentas bancarias, clientes y transacciones) están 100% segregadas por empresa.
- **Inexistencia de SuperAdmin:** No existe ningún rol con visibilidad o acceso global no restringido. Todo empleado (incluido `rol = 'ADMIN'`) pertenece exclusivamente a la empresa donde fue dado de alta.
- Un mismo número de documento o código de empleado puede existir en dos empresas distintas sin colisión, garantizado a nivel de base de datos por restricciones compuestas `UNIQUE (id_empresa, numero_documento)` y `UNIQUE (id_empresa, codigo_empleado)` en la tabla `empleados`.
- Si un directivo administra múltiples empresas, debe contar con un registro contractual e independiente en cada una de ellas (`id_empleado` único por empresa). El procedimiento `sp_login_empleado` prohíbe terminantemente cualquier excepción o bypass de acceso cruzado entre razones sociales.

### RN-LOG-03: Persistencia de Empresa en Estación de Trabajo
- La última empresa seleccionada con éxito se guarda en el almacenamiento local del equipo (`localStorage` bajo la clave `last_selected_empresa`).
- Al cargar la pantalla de login, el sistema preselecciona automáticamente dicha empresa para agilizar el flujo diario del operador, con fallback a la primera empresa activa disponible.

### RN-LOG-04: Bloqueo Temporal Inteligente por Intentos Fallidos
- Tras 3 intentos fallidos consecutivos de ingreso de contraseña para un empleado dentro de la misma empresa, la cuenta queda bloqueada automáticamente por **15 minutos** (`bloqueado_hasta`).
- Los intentos exitosos de login restablecen inmediatamente el contador `intentos_fallidos` a cero y limpian `bloqueado_hasta`.

### RN-LOG-05: Reingreso Transparente de Sesiones Huérfanas y Auditoría
- Si un operador cierra la pestaña del navegador o sufre un corte de energía/red sin haber ejecutado logout, el sistema permite el reingreso autenticando las credenciales, marcando la sesión anterior como `'LIBERADA_POR_NUEVO_LOGIN'` y creando la nueva sesión activa.
- Todos los eventos de inicio de sesión, intentos fallidos, bloqueos y liberaciones se registran de forma inmutable en `auditoria_sesiones`.

### RN-LOG-06: Aislamiento de Sucursales por Empresa y Token
- En la etapa de selección de sede (`/select-branch`), la función `fn_sucursales_por_token` devuelve únicamente aquellas sucursales asignadas al empleado que pertenecen estrictamente a la empresa con la que se inició sesión (`s.id_empresa = v_sesion.id_empresa`).

### RN-LOG-07: Inmutabilidad de Contexto y Logout Obligatorio
- Queda prohibida la conmutación de empresa "en caliente" con una sesión abierta. Para cambiar de empresa, el operador debe cerrar sesión formalmente (`logout`), destruyendo el token activo.

### RN-LOG-08: Soporte de Doble Identificador
- El operador puede autenticarse indistintamente mediante su **DNI / Documento de Identidad** o su **Código de Empleado**, conservando la validación del método en el procedimiento almacenado `sp_login_empleado`.

### RN-LOG-09: Identidad Visual Corporativa Dinámica
- La interfaz visual adapta el logotipo y los datos fiscales (RUC, Razón Social) de la empresa seleccionada tanto en el formulario de login como en la pantalla de selección de sucursal (`SelectBranch.jsx`), leyendo `logo_url` desde la tabla `empresas`.

### RN-LOG-10: Control de Caja Post-Login y Enrutamiento Inteligente
- Al confirmar la sucursal de trabajo en `SelectBranch.jsx`, el sistema consulta el estado de la caja física del empleado mediante la función `fn_verificar_estado_caja`:
  1. **Caja abierta de fecha anterior:** Si el operador dejó una caja abierta de un día previo, se muestra advertencia y se redirige obligatoriamente a `/caja/cajas` para su regularización o cierre.
  2. **Sin caja abierta hoy:** Si el operador no tiene caja abierta para la fecha actual, se redirige inmediatamente a `/caja/apertura` para obligar al arqueo e inicio de turno antes de cualquier operación en ventanilla.
  3. **Caja abierta hoy:** Si el operador ya cuenta con su caja aperturada para la jornada, se redirige directamente al panel principal `/dashboard`.

---

## 7. Aislamiento por Naturaleza (Arquitectura Multi-Empresa)

### RN-NAT-01: Catálogos Financieros Maestros Globales
- Las entidades del sistema financiero regulado (`bancos`) y medios de pago electrónicos (`billeteras`) son catálogos maestros universales de ámbito país (SBS / Perú).
- Son compartidos de forma transparente por todas las empresas del sistema y no se duplican por razón social.
- Cada empresa restringe su operatividad financiera asociando únicamente los bancos requeridos en sus `cuentas_empresa` y `agentes_bancarios`.

### RN-NAT-02: Padrón Maestro Centralizado de Clientes y Admisión por Empresa
- **Ficha Centralizada Colaborativa:** El registro filiatorio civil de clientes (`clientes`: DNI, RUC, nombres, apellidos, razón social) y sus datos de contacto (teléfono, correo, dirección), así como sus cuentas bancarias (`cuentas_cliente`) y billeteras (`billeteras_digitales`), constituyen un padrón maestro único global.
- **Actualización Directa Compartida:** La actualización de teléfonos, correos o direcciones realizada por cualquier empresa impacta directamente la ficha maestra centralizada, beneficiando a todas las empresas con la información de contacto más reciente. Se preserva trazabilidad de auditoría (`updated_by`, `updated_at`).
- **Control de Admisión y Bloqueo por Empresa:** El estado operativo del cliente es estrictamente local por empresa (`empresa_cliente`: `id_empresa`, `id_cliente`, `estado` [ACTIVO, BLOQUEADO, OBSERVADO], `observaciones`). Si una empresa bloquea u observa a un cliente por disputas o alertas de seguridad, dicho bloqueo no inhabilita al cliente en las demás empresas del sistema.

### RN-NAT-03: Catálogos Internos Híbridos con Copy-on-Write (CoW)
- Los catálogos de gestión interna de caja (`conceptos`) y de servicios/operaciones (`tipos_transaccion`) operan bajo un modelo híbrido:
  1. **Plantilla Base Global:** Registros maestros compartidos provistos por la plataforma con `id_empresa IS NULL`.
  2. **Extensión Local:** Cada empresa puede crear conceptos y tipos de transacción específicos (`id_empresa = mi_empresa`).
  3. **Personalización / Desactivación CoW:** Si una empresa modifica el nombre o desactiva (`activo = false`) un concepto o tipo de transacción global, el sistema clona automáticamente el registro vinculándolo a su empresa (`id_empresa = mi_empresa`, `id_concepto_origen = id_global`), asegurando que las consultas locales resuelvan la versión personalizada sin alterar a las demás empresas.

### RN-NAT-04: Remesas 100% Intra-Empresa
- El circuito de giros y remesas opera con aislamiento estricto por razón social: `id_sucursal_origen` y `id_sucursal_destino` deben pertenecer obligatoriamente a la misma empresa (`id_empresa`).
- No se admiten transferencias de giros inter-empresa ni mecanismos de compensación/clearing entre razones sociales distintas; cada empresa administra sus propios fondos, comisiones y saldos de forma hermética.

### RN-NAT-05: Rol ADMIN Estricto por Empresa
- Todo usuario, incluidos los administradores (`rol = 'ADMIN'`), pertenece y opera única y exclusivamente en la empresa donde fue creado (`empleados.id_empresa`).
- Se prohíbe el acceso de administradores a empresas ajenas en el login. Si un directivo administra múltiples empresas, debe contar con un registro formal de empleado en cada una de ellas (amparado por las claves compuestas de unicidad).

### RN-NAT-06: Fondos, Corresponsales e Infraestructura Propios
- Las entidades de infraestructura física y financiera (`sucursales`, `cajas`, `cuentas_empresa`, `agentes_bancarios`, `turnos_agente`) pertenecen al 100% a una sola empresa (`id_empresa`).
- Los saldos en efectivo de ventanilla y los saldos bancarios en cuentas corrientes o POS de corresponsalía nunca se comparten ni consolidan entre empresas.

---

## 8. Seguridad Operativa, Mensajería y Autorización por PIN

### RN-PIN-01: Generación y Unicidad Absoluta
- **Formato:** Código alfanumérico aleatorio de exactamente 6 caracteres.
- **Alfabeto Seguro (Exclusión de ambigüedad):** Se excluyen los caracteres `0` (cero), `O` (o mayúscula), `1` (uno), `I` (i mayúscula) y `L` (ele). Se utiliza el conjunto de 31 caracteres seguros: `23456789ABCDEFGHJKLMNPQRSTUVWXYZ`.
- **Garantía de Unicidad:** Restricción `UNIQUE` en la columna `codigo` de la tabla `codigos_autorizacion`. La función generadora valida en bucle garantizando que ningún código se repita históricamente en la base de datos.

### RN-PIN-02: Catálogo de Acciones Autorizadas
- Todo código de autorización generado por el Supervisor debe clasificarse en:
  - `GENERICO`: Válido como comodín para cualquier operación de la sucursal designada.
  - `APERTURA_CAJA`: Exclusivo para autorizar descuadres en apertura de turno (`sp_aperturar_caja`).
  - `ANULACION_REMESA`: Exclusivo para cancelaciones de remesas/giros.
  - `ANULACION_MOVIMIENTO_CAJA`: Exclusivo para anulación de movimientos de caja física.
  - `ANULACION_AGENTE`: Exclusivo para reversión de operaciones de agentes bancarios.
  - `OTRO`: Autorización general con justificación obligatoria.

### RN-PIN-03: Asignación Estricta y Validación de Identidad
- Todo PIN se emite para una **Sucursal** y un **Empleado Destino** específicos.
- Al validar y consumir el PIN en ventanilla, el backend verifica que el usuario en sesión coincida con el empleado destino asignado, previniendo el intercambio o préstamo de códigos entre cajeros.

### RN-PIN-04: Ciclo de Vida y Expiración Ineludible
- **Un Solo Uso (Atómico):** Al consumirse exitosamente, el PIN pasa de inmediato a `CONSUMIDO` con fecha/hora, ID de caja y referencia de la operación afectada.
- **Expiración por Cierre de Caja:** Al cerrarse la caja del cajero (`sp_cerrar_caja`), los códigos activos asociados pasan a `EXPIRADO`.
- **Expiración de Seguridad:** Todo código activo del día expira automáticamente a las 23:59:59 del día de su creación.
- **Revocación:** El Supervisor puede anular manualmente cualquier PIN que permanezca en estado `ACTIVO`.

### RN-PIN-05: Recepción en Tiempo Real en Dropdown
- El centro de notificaciones y recepción de PINs se ubica en el ícono de sobre del encabezado de la aplicación (`AppHeader.jsx`).
- Cuenta con un badge indicador de no leídos/activos y actualización instantánea vía Supabase Realtime.

---

## 9. Comprobantes y Facturación (2026-10-29 15:38:00-05:00)

> El detalle exhaustivo de cada regla (`RN-FAC-01` a `RN-FAC-26`) se documenta en [`docs/modulos/facturacion.md`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/docs/modulos/facturacion.md). A continuación se resumen las reglas estructurales transversales:

### RN-FAC-01 / RN-FAC-02 / RN-FAC-03: Alcance, Objeto Facturable y Tipos de Comprobante
- En la etapa actual los comprobantes se emiten como **registro interno**, con modelo de datos preparado para integrarse en la Fase F7 con SUNAT mediante un proveedor OSE/PSE.
- **Objeto único facturable:** la comisión de la remesa (`remesas.comision > 0`). El capital del giro (`monto`) y `otros_gastos` nunca integran la base ni el total del comprobante.
- **Tipos soportados:** Boleta de Venta (`03`), Factura (`01`), Nota de Crédito (`07`), Nota de Débito (`08`) y Ticket / Nota de venta interna no fiscal (`00`).

### RN-FAC-04 a RN-FAC-07: Emisión Manual Posterior y Relación 1 a 1 con la Remesa
- Las remesas se registran sin comprobante; la emisión es **manual posterior** desde `/facturacion/emitir` sin límite de tiempo desde el registro de la remesa.
- Cada comprobante corresponde a **una sola remesa** (sin agrupación), y cada remesa admite **como máximo un comprobante vigente** (`estado = 'EMITIDO'`).

### RN-FAC-08 a RN-FAC-11: Adquirente, Validación de RUC y Snapshot Inmutable
- Todo comprobante exige un cliente identificado del padrón (`id_cliente NOT NULL`, por defecto el remitente de la remesa, modificable por otro cliente no `BLOQUEADO` en `empresa_cliente`).
- Para Factura se exige `tipo_documento = 'RUC'` validado localmente (11 dígitos, prefijo `10/15/16/17/20` y dígito verificador módulo 11).
- Al emitir se guarda en `comprobantes` un **snapshot inmutable** de tipo/número de documento, denominación y dirección del cliente.

### RN-FAC-12 a RN-FAC-15: Impuestos, Tasa Parametrizable y Moneda
- `remesas.comision` **ya incluye el IGV** (`monto_total = remesas.comision`).
- La afectación (`'10'` Gravada por defecto, `'20'` Exonerada, `'30'` Inafecta) y el `porcentaje_igv` (`18.00%` por defecto) se configuran por empresa en `empresas`. En operaciones gravadas: `monto_gravado = ROUND(monto_total / (1 + porcentaje_igv / 100), 2)` y `total_igv = monto_total - monto_gravado` (cuadre exacto al céntimo, `RN-FIN-01`). En Ticket interno no se desglosa IGV.
- El comprobante conserva la moneda de la remesa (`PEN` o `USD`); en `USD` exige `tipo_cambio > 0`.

### RN-FAC-16 a RN-FAC-18: Series por Sucursal, Correlativo Atómico y Contingencia
- Series configuradas en `numeracion_comprobantes` por `(id_empresa, id_sucursal, id_tipo_comprobante, serie)` y administradas solo por `rol = 'ADMIN'`. El comprobante usa la serie de `remesas.id_sucursal_origen`.
- Si una serie tiene comprobantes emitidos, se bloquea cambiar serie/sucursal/tipo y `correlativo_actual` solo puede avanzar. La asignación normal es atómica (`SELECT ... FOR UPDATE`) a 8 dígitos (`'00000001'`).
- Se soportan **series físicas de contingencia** (`es_contingencia = true`), donde el cajero digita el correlativo del talonario físico validando unicidad.

### RN-FAC-19 a RN-FAC-22: Anulación, Nota de Crédito, PIN de Supervisor e Inmutabilidad
- Factura y Boleta se anulan únicamente emitiendo una **Nota de Crédito** (sin límite de días); el Ticket interno se anula cambiando su estado a `ANULADO` con motivo obligatorio solo el mismo día de su emisión (`fecha_emision = CURRENT_DATE`).
- `ADMIN` y `SUPERVISOR` anulan o emiten NC/ND directamente; `CAJERO` requiere PIN de supervisor (`'ANULACION_COMPROBANTE'` o `'GENERICO'`, `RN-PIN-02`).
- `sp_anular_remesa` bloquea anular una remesa con Factura/Boleta vigente (exige emitir antes su NC) y anula automáticamente su Ticket interno si es del mismo día. Anular un comprobante nunca anula la remesa. Ningún comprobante emitido es editable (`RN-AUD-01`).

### RN-FAC-23 a RN-FAC-26: Caja Abierta por Rol, Contado, Impresión Dual y Reportes
- `CAJERO` requiere caja `ABIERTA` hoy en su sucursal (`id_caja` vinculado); `ADMIN` y `SUPERVISOR` pueden emitir/anular sin caja abierta. No genera filas en `movimientos_caja`.
- `forma_pago` es siempre `'CONTADO'`. En Historial y Reportes, `CAJERO` ve su sucursal activa y `ADMIN`/`SUPERVISOR` toda la empresa.
- Impresión/descarga en **Ticket térmico 80 mm** (`configuracion_ticket` + QR fiscal) y **A4 PDF**, más envío rápido por WhatsApp, y **Registro de Ventas** exportable a CSV/Excel en `/reportes/facturacion`.

### RN-FAC-27: Alcance de Comprobantes Internos y Tickets Térmicos (2026-11-06 14:45:00-05:00)
- **Operación Local con Numeración Interna:** La emisión y control de comprobantes opera de forma 100% autónoma con correlativos atómicos y diseño térmico de 80 mm gestionado internamente por el sistema (`configuracion_ticket` y `numeracion_comprobantes`).
- **Desestimación de PSE / OSE SUNAT en Línea:** Queda formalmente desestimada la conexión en línea o certificación electrónica con operadores PSE / OSE o consumo de APIs SUNAT directas en esta etapa de desarrollo.

---

## 10. Reglas del Módulo Dashboard (`MOD-20`)

### RN-DSH-01: Alcance de Visibilidad por Rol y Filtro de Sucursal (2026-10-30 06:30:07-05:00)
- **Aislamiento Multi-Tenant:** Toda métrica del Dashboard se filtra estrictamente por el `id_empresa` de la sesión activa (`fn_validar_token`).
- **`ADMIN` y `SUPERVISOR`:** Acceso al consolidado global de la empresa con selector dinámico para filtrar por cualquier sucursal activa de la razón social.
- **`EMPLEADO`:** Acceso exclusivo a los indicadores operativos de su sucursal activa y su turno en curso.

### RN-DSH-02: Monitor de Estado Operativo en Vivo (Reemplazo de Apertura Diferida) (2026-10-30 06:30:07-05:00)
- Se descarta el mecanismo antiguo de apertura diferida de cuentas y agentes en el Dashboard (`PanelAperturaDiferida.jsx`) por contradecir `RN-AIS-02` (Cuentas Empresa 24/7) y `RN-AIS-05` (Agentes con doble saldo).
- Se sustituye por un monitor de estado en vivo de Cajas Diarias y Agentes Corresponsales (`ABIERTA`, `CERRADA`, `SIN TURNO`) con navegación directa a sus consolas operativas.

### RN-DSH-03: Tarjetas KPI Superiores, Multi-Divisa y Privacidad por Rol (2026-10-30 06:55:29-05:00)
- **Tarjeta 1 (Efectivo en Cajas):** Saldo físico estimado en ventanilla hoy (`saldo_inicial + ingresos + remesas_recibidas - egresos`) y conteo de cajas abiertas según el alcance del rol.
- **Tarjeta 2 (Remesas del Día):** Cantidad y montos separados en `PEN` y `USD` de remesas enviadas hoy vs. entregadas hoy (sin incluir `ANULADA`).
- **Tarjeta 3 (Liquidez en Agentes):** Suma de Saldo en Cuenta POS y Saldo en Efectivo Gaveta de agentes activos dentro del alcance, separado por moneda.
- **Tarjeta 4 (Diferenciada por Rol):** Para `ADMIN`/`SUPERVISOR` muestra Saldos Globales de `cuentas_empresa` + Comisiones del Día (`PEN`/`USD`); para `EMPLEADO` muestra solo el saldo de sus cuentas asignadas (`asignacion_cuenta_empleado`) + total de Remesas Pendientes de Pago en su sucursal.

### RN-DSH-04: Gráfico Principal (`MainChart.jsx`), Filtros de Período y Pie por Canal (2026-10-30 12:35:00-05:00)
- **Series:** Remesas Enviadas (`monto + comision + otros_gastos`), Remesas Entregadas (`monto`) y Volumen de Operaciones de Agente (`monto_ing + monto_sal`).
- **Filtros Temporales:** `7 Días` (diario), `Mes Actual` (diario) y `Año Actual` (mensual).
- **Aislamiento de Divisa:** Conmutador estricto `PEN (S/)` y `USD ($)` para evitar mezclar escalas (`RN-FIN-02`).
- **Pie de Canal:** Desglose porcentual y monetario en el período para Ventanilla Efectivo, Cuentas Empresa (Asociados) y Agente Bancario, más contador de remesas pendientes de cobro creadas.

### RN-DSH-05: Monitor Operativo Inferior, Bandeja de Pendientes y Alertas (2026-10-30 12:35:00-05:00)
- **Monitor en Vivo:** Cajas diarias del día (`ABIERTA`/`CERRADA`, cajero, saldo estimado) y Agentes Corresponsales (`ABIERTA`/`SIN_TURNO`, banco, saldos cuenta/efectivo).
- **Bandeja Rápida de Pendientes:** Top 10 remesas en estado `REGISTRADA` o `COBRADA_PARCIALMENTE` dirigidas a la sucursal de alcance.
- **Alertas Inteligentes:** Detección de cajas huérfanas (`PENDIENTE_CIERRE`), advertencia de turno no abierto hoy (`SIN_CAJA_HOY`) y sobregiro de cuentas bancarias o agentes (< 0.00).

---

## 9. Módulo de Recursos Humanos y Control de Empleados (MOD-17) (2026-10-30 17:15:00-05:00)

### RN-RH-01: Origen de la Marcación por Token de Sesión Activa
- Toda marcación de asistencia se efectúa desde la sesión activa del usuario a través de su token seguro de autenticación (`p_token uuid`).
- El backend resuelve de forma atómica y segura el `id_empleado`, `id_empresa` y `id_sucursal` del colaborador (`fn_validar_token`), evitando suplantaciones o manipulación de parámetros en el frontend.

### RN-RH-02: Doble Acceso en Interfaz de Usuario
- El registro de marcas de asistencia está disponible en dos puntos de la aplicación:
  1. **Acceso Rápido en Header (`AppHeader.jsx`):** Botón y badge interactivo de 1-clic que refleja el estado actual de la jornada (*Sin Marcar*, *En Jornada*, *En Refrigerio*, *Jornada Finalizada*) y permite la acción contextual inmediata.
  2. **Panel Personal del Colaborador (`/rh/marcaciones`):** Vista dedicada con reloj digital sincronizado, tarjetas de resumen, bitácora de marcas del día y buscador de historial mensual.

### RN-RH-03: Secuencia de Ciclo Continuo de Jornada
- Cada colaborador realiza una jornada continua de un turno por fecha calendario:
  $$\text{ENTRADA} \longrightarrow (\text{Opcional } \text{INICIO\_REFRIGERIO} \longrightarrow \text{FIN\_REFRIGERIO}) \longrightarrow \text{SALIDA}$$
- Una vez registrada la `SALIDA`, la jornada queda finalizada y no se permiten más marcaciones en ese día para ese empleado (salvo regularización supervisada por contingencia).

### RN-RH-04: Refrigerio Opcional y Validación de Transición
- El ciclo de refrigerio es opcional (para jornadas reducidas o personal que no almuerza en la sede). El empleado puede registrar su `SALIDA` directamente tras haber registrado `ENTRADA`.
- Se prohíbe registrar `FIN_REFRIGERIO` si no existe previamente un `INICIO_REFRIGERIO` en el mismo día.

### RN-RH-05: Autonomía por Fecha Calendario (`current_date`)
- Cada día arranca en estado limpio `SIN_ENTRADA`.
- Si el colaborador olvidó registrar su salida el día anterior, dicha jornada pasada permanece en auditoría como incompleta (*"Sin Salida Registrada"*) sin bloquear ni impedir que el colaborador marque su `ENTRADA` en la fecha actual.

### RN-RH-06: Interdependencia con Caja de Ventanilla (Advertencia Visible)
- La asistencia y la caja física son operativamente independientes (no generan bloqueo duro), pero el sistema emite una **advertencia visible (toast / alerta contextual)** en los siguientes casos:
  1. Si el usuario intenta aperturar caja física (`/caja/apertura`) o registrar movimientos en ventanilla sin haber marcado `ENTRADA` en el día.
  2. Si el usuario intenta registrar `SALIDA` de su jornada manteniendo una caja física en estado `ABIERTA` en la sucursal.

### RN-RH-07: Supervisión y Marcación Manual de Contingencia
- En la consola de supervisión (`/rh/asistencia`), los usuarios con rol `ADMIN` o `SUPERVISOR` disponen de monitoreo en tiempo real del personal de su alcance.
- Ante fallas de fluido eléctrico, averías de hardware o comisiones externas, el supervisor puede registrar una marcación manual a nombre del empleado (`metodo_marcacion = 'MANUAL'`), siendo mandatorio registrar el motivo/observación y preservando la autoría inmutable del supervisor en `created_by`.

### RN-RH-08: Gestión de Permisos y Vacaciones
- Todo permiso es solicitado por el empleado desde `/rh/permisos` en estado `PENDIENTE` (Tipos: `VACACIONES`, `ENFERMEDAD`, `PERSONAL`, `OTRO`), especificando fechas de inicio/fin y justificación.
- La aprobación o rechazo es potestad exclusiva de usuarios con rol `ADMIN` o `SUPERVISOR`, registrando fecha y responsable (`aprobado_por`).

### RN-RH-09: Deducción Salarial Proporcional por Ausencias Sin Goce
- Cada permiso aprobado define si es con goce de haber (`con_goce_haber = true`) o sin goce (`false`).
- Si es sin goce de haber, los días no laborados dentro del período se descuentan de forma proporcional del sueldo base mensual en la pre-liquidación:
  $$\text{Deducción Ausencias} = \left(\frac{\text{Salario Base}}{30}\right) \times \text{Días Sin Goce}$$
- Los feriados registrados en `dias_no_laborados` no descuentan del salario base.

### RN-RH-10: Origen de Fondos para Pagos y Adelantos de Sueldo
- Se prohíbe el uso de dinero en efectivo de la gaveta de ventanilla de las cajas físicas para pagar sueldos o adelantos.
- El módulo de pagos opera como registro administrativo de Recursos Humanos vinculado como origen a una **Cuenta Bancaria Corporativa específica para este rubro (Planilla / Gastos Administrativos)** (`cuentas_empresa`).

### RN-RH-11: Deducción Automática de Adelantos en Liquidación Mensual
- No existe límite porcentual acumulativo para adelantos dentro del mes.
- Al generar la liquidación mensual de un período (`YYYY-MM`), el sistema computa de forma atómica:
  $$\text{Neto a Pagar} = \text{Salario Base} - \sum \text{Adelantos Pagados del Período} - \text{Deducción Ausencias Sin Goce}$$

### RN-RH-12: Directorio Corporativo y Alertas de Cumpleaños
- A partir de la fecha de nacimiento (`fecha_nacimiento`) de los colaboradores de la empresa:
  1. Se presenta una notificación o badge en `AppHeader` para alertar si hoy o en los próximos 7 días un compañero cumple años.
  2. En `/dashboard`, se visualiza una tarjeta informativa con los cumpleaños del mes.
  3. En `/rh/directorio`, se expone la lista de compañeros de equipo de la empresa con sus fechas destacadas para fomentar la confraternidad organizacional.

---

## 9. Catálogos Financieros y Conceptos de Caja

### RN-CON-01: Clasificación por Naturaleza Contable
- Todo concepto de caja clasifica obligatoriamente los movimientos como **`INGRESO`** (suma al saldo físico de la caja) o **`EGRESO`** (resta del saldo físico de la caja).

### RN-CON-02: Diferenciación entre Estado Operativo y Visibilidad en Ventanilla
- **`activo` (Estado General):** Determina si el concepto sigue existiendo operativamente en la empresa.
- **`visible` (Visibilidad en Ventanilla):** Permite ocultar temporalmente un concepto de los combos o selectores desplegables de ventanilla de caja física (`sp_obtener_conceptos_caja`), evitando que los cajeros lo seleccionen en la operación diaria, sin alterar los movimientos históricos previos ni reportes contables (`RN-AUD-01`).

### RN-CON-03: Doble Control Administrativo de Visibilidad
- En [`ConceptosAdmin.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/admin/ConceptosAdmin.jsx), el administrador cuenta con doble mecanismo de control: un switch interactivo directo en la columna de la tabla (`DataTableGenerico`) para alternar con un solo clic, y un switch dentro del modal de creación/edición.








---

## 10. Traslados de Dinero desde Caja a Cuentas de Agentes Bancarios

### RN-CAJA-17: Traslado de Dinero a Cuenta de Agente (`id_concepto = 9`)
- **Naturaleza e Impacto:** Al seleccionar el concepto *"TRASLADO-->CUENTA AGENTE"* (`id_concepto = 9`), se genera una salida de efectivo en la caja física (`monto_salida = monto`, `medio = 'EFECTIVO'`) y un abono en cuenta bancaria en el agente bancario seleccionado (`impacto_saldo = 'CUENTA'`, `id_tipo_transaccion = 23`).
- **Actualización de Saldos del Agente:** Incrementa de inmediato `saldo_cuenta_actual` en la tabla `agentes_bancarios`. Si el agente cuenta con un turno abierto (`turnos_agente`), incrementa también su `saldo_cuenta_actual` en el turno.
- **Tolerancia a Turnos Inactivos:** Se permite la operación aunque el agente no tenga un turno abierto actualmente, acreditando los fondos en su saldo permanente de cuenta.
- **Responsable del Movimiento:** El campo responsable en `movimientos_caja` se fija estrictamente con el valor `'Sistema'`.
- **Número de Operación:** Se habilita un campo opcional para registrar el `nro_operacion` en `transacciones_agente` y en la glosa del movimiento de caja para trazabilidad bancaria.
- **Selección Interactiva y Resumen Previo:** La interfaz muestra la lista completa de agentes activos con buscador en tiempo real, admitiendo selección mediante doble clic en la fila y exigiendo confirmación explícita mediante un modal de resumen antes de persistir la transacción.
- **Trazabilidad y Anulación Reversible:** En caso de anulación del movimiento de egreso, el sistema reconoce el `impacto_saldo = 'CUENTA'` y revierte el abono deduciendo el saldo de la cuenta bancaria del agente.

### RN-CAJA-18: Traslado de Dinero a Cuenta de Asociado / Empresa (`id_concepto = 8`)
- **Naturaleza e Impacto:** Al seleccionar el concepto *"TRASLADO-->CUENTA ASOCIADO"* (`id_concepto = 8`), se genera un egreso de efectivo en la caja física (`monto_salida = monto`, `medio = 'EFECTIVO'`) y un abono en la cuenta corporativa de la empresa seleccionada (`id_tipo_transaccion = 46`, `naturaleza = 'INGRESO'`).
- **Actualización de Saldo Corporativo:** Incrementa de inmediato `saldo_actual = saldo_actual + monto` en `cuentas_empresa` y genera la fila correspondiente en `transacciones_cuenta_empresa`.
- **Filtro Estricto de Moneda y Alcance:** Se listan todas las cuentas activas de la empresa cuya moneda sea estrictamente Soles (`moneda = 'PEN'`).
- **Responsable del Movimiento:** El campo responsable en `movimientos_caja` se fija estrictamente con el valor `'Sistema'`.
- **Número de Operación:** Se habilita un campo opcional para registrar el `nro_operacion` en `transacciones_cuenta_empresa` y en la glosa del movimiento de caja para trazabilidad bancaria.
- **Selección Interactiva y Resumen Previo:** La interfaz muestra la lista completa de cuentas activas en Soles con buscador en tiempo real, admitiendo selección mediante doble clic en la fila y exigiendo confirmación explícita mediante un modal de resumen antes de persistir la transacción.
- **Trazabilidad y Anulación Reversible:** En caso de anulación del movimiento de egreso (`sp_anular_movimiento_caja`), al identificar `id_transaccion_cuenta`, el sistema descuenta de inmediato el saldo en `cuentas_empresa` y anula la transacción en `transacciones_cuenta_empresa`.


---

## 11. Integración de Remesas Recibidas en Caja Diaria

### RN-CAJA-19: Integración de Remesas de Emergencia en Caja Activa (2026-11-01 22:00:00-05:00)
- **Ámbito Sucursal-Fecha:** Toda remesa en moneda Soles registrada con origen en la sucursal activa durante la fecha de apertura de la caja (`r.id_sucursal_origen = v_caja.id_sucursal AND r.fecha_creacion::date = v_caja.fecha_apertura::date AND r.estado != 'ANULADA'`) se atribuye contablemente a la única caja abierta de dicha sucursal, independientemente de si fue registrada por el cajero titular o por un Administrador/Supervisor ante contingencias o emergencias operativas.
- **Impacto Financiero:** El total recaudado (`monto + comision + otros_gastos`) incrementa automáticamente los ingresos y el saldo en efectivo teórico del sistema (`sp_obtener_resumen_caja_activa`).
- **Exigibilidad en Arqueo:** En el arqueo ciego de fin de turno (`sp_cerrar_caja`), el conteo físico de la gaveta exige dicho dinero, garantizando que el dinero recaudado por emergencias cuadre con la caja.
- **Trazabilidad y Visibilidad:** La tabla de remesas recibidas de la caja muestra la columna *"Registrado Por"*, destacando con un badge distintivo cuando la remesa fue registrada por un rol `ADMIN` o `SUPERVISOR`.

### RN-CAJA-20 / RN-REM-05: Vinculación Estricta de Remesa a Caja (`remesas.id_caja`) (2026-11-01 23:35:00-05:00)
- **Caja Única por Sucursal y Recaudación Compartida:** En cada sucursal opera una sola caja abierta por jornada. Toda remesa registrada en ventanilla (sea por el cajero titular o por un Administrador/Supervisor en casos de emergencia o apoyo) ingresa directamente a dicha caja abierta y se vincula explícitamente mediante `remesas.id_caja`.
- **Bloqueo sin Caja Abierta:** Si la caja de la sucursal no está aperturada hoy o ya fue cerrada el día de hoy, ningún usuario (incluidos administradores y supervisores) puede registrar remesas de ventanilla en dicha sede.
- **Trazabilidad Dual:** `remesas.id_caja` garantiza a qué caja ingresó físicamente el dinero recaudado, mientras que `remesas.creado_por` conserva la identidad exacta del empleado/administrador que atendió la ventanilla.


### RN-REM-06: Cobro Multisede (Red Abierta de Sucursales) (2026-11-03 06:15:00-05:00)
- **Libertad de Cobro:** El beneficiario de una remesa puede presentarse a cobrar su dinero en **cualquier sucursal activa** de la empresa, sin estar obligado a acudir a la sucursal asignada al momento de la emisión.
- **Sucursal Prevista vs. Sucursal Efectiva:** La columna `id_sucursal_destino` pasa a funcionar como la *Sucursal Prevista / Declarada* para proyecciones de liquidez. Al momento de pagarse el giro, el sistema actualiza de forma obligatoria `id_sucursal_entrega` con el identificador de la sucursal donde efectivamente se entregó el dinero, y `entregado_por` con el cajero actuante.
- **Visibilidad Dual de Compromisos:** La supervisión administrativa expone tanto el pasivo global de la empresa como la demanda estimada por sucursal prevista.

### RN-REM-07: Caducidad a 30 Días y Reactivación Exclusiva por el Administrador (2026-11-03 06:15:00-05:00)
- **Plazo de Caducidad:** Toda remesa en estado `REGISTRADA` o `COBRADA_PARCIALMENTE` cuyos fondos no hayan sido cobrados dentro de los **30 días calendario** posteriores a su emisión (`fecha_creacion < (NOW() - INTERVAL '30 days')`) transiciona automáticamente al estado `VENCIDA`.
- **Bloqueo en Ventanilla:** Una remesa en estado `VENCIDA` no puede ser liquidada por ningún operador de ventanilla ordinario, impidiendo pagos fuera de término.
- **Reactivación Administrativa:** La facultad de reactivar una remesa vencida es exclusiva del rol `ADMINISTRADOR` o `SUPERVISOR` (`sp_reactivar_remesa_vencida`). La reactivación revierte el estado a `REGISTRADA` y exige el registro inmutable de: empleado que reactiva, fecha/hora y motivo justificado en el campo de observaciones/auditoría.

### RN-REM-08: Liquidación Unidivisa Estricta en Soles (PEN) (2026-11-03 06:15:00-05:00)
- **Entrega Unidivisa en Ventanilla:** Todo desembolso de remesa en ventanilla se liquida **invariablemente en Soles (PEN)**, independientemente de que el envío haya sido captado en Dólares Americanos (`USD`).
- **Conversión al Tipo de Cambio Pactado:** Si la remesa se originó en USD, el monto en Soles a entregar al beneficiario se calcula multiplicando el importe por el `tipo_cambio` registrado en la cabecera al momento de la emisión.
- **Cálculo de Cobertura:** El semáforo de liquidez de caja contrasta el 100% de los compromisos por pagar contra el `saldo_efectivo` en Soles de la caja abierta de la sucursal.

### RN-REM-09: Búsqueda Histórica Multicriterio y Exportación de Datos (2026-11-03 06:15:00-05:00)
- **Consulta Avanzada (MOD-05):** La consola administrativa incorpora un motor de búsqueda multicriterio con filtros combinables: código de remesa, DNI/RUC y nombres de remitente/beneficiario, rango de fechas con atajos rápidos, estado (`REGISTRADA`, `COBRADA`, `COBRADA_PARCIALMENTE`, `ANULADA`, `VENCIDA`), medio de entrega / billetera digital, sucursales de origen y entrega, y rango de montos.
- **Trazabilidad y Expansión:** La grilla de resultados integra `FilaExpandibleGenerica` para consultar el desglose de fracciones pagadas, comprobantes fiscales emitidos y visualización de vouchers bancarios adjuntos.
- **Exportación UTF-8 con BOM:** El sistema permite la exportación de las consultas filtradas a formato CSV / Excel aplicando cabecera BOM UTF-8 (`\uFEFF`) para garantizar la integridad de caracteres especiales y compatibilidad total con hojas de cálculo.

### RN-REM-10: Fraccionamiento Exclusivo en Moneda Nacional (PEN) (2026-11-06 14:45:00-05:00)
- **Restricción Unidivisa:** El servicio de entrega o pago fraccionado de remesas (`remesas_fracciones`) está reservado exclusivamente para giros emitidos en **Soles (PEN)**.
- **Prohibición en Dólares:** Las remesas registradas en Dólares Americanos (`USD`) no admiten fraccionamiento de entrega; deben liquidarse en un único pago en ventanilla (convertido a Soles según el tipo de cambio pactado).
- **Validación Dual:** La restricción se aplica en el frontend (`FormularioNuevaRemesa.jsx`) omitiendo el flujo de fraccionamiento para divisas extranjeras, y en el backend (`sp_registrar_remesa_fraccionada`) rechazando cualquier intento con divisa distinta de `PEN`.

### RN-REM-11: Liquidez Consolidada Inter-Sedes (Sin Compensación Contable) (2026-11-06 14:45:00-05:00)
- **Bolsa de Liquidez Unificada:** Los flujos y compromisos de giros entre sucursales de la misma empresa operan bajo el principio de caja y tesorería corporativa consolidada.
- **Sin Cámara de Compensación (Clearing):** No se generan asientos contables de compensación inter-sedes ni se requiere un submódulo de liquidación recíproca entre sucursales; la compensación se refleja naturalmente en el balance y disponibilidad consolidada de la empresa.

---

## 12. Reglas de la Torre de Control y Supervisión Operativa (2026-11-04 16:40:00-05:00)

### RN-TOR-01: Semáforo y Alerta de Techo Máximo de Gaveta
- **Configuración por Sucursal:** Cada sucursal dispone de un campo `limite_efectivo_gaveta numeric(12,2)` (por defecto S/ 5,000.00), configurable por el Administrador.
- **Semáforo Porcentual:**
  - 🟢 **Normal:** Saldo estimado en gaveta < 70% del límite de la sucursal.
  - 🟡 **Alerta Preventiva:** Saldo estimado entre 70% y 99% del límite.
  - 🔴 **Excedido (Crítico):** Saldo estimado $\ge$ 100% del límite. Advierte riesgo de sobreacumulación y exige evacuación mediante traslado a banco o a otra sucursal.

### RN-TOR-02: Cierre Forzoso Administrativo por Supervisión
- **Facultad de Desbloqueo:** El Administrador o Supervisor tiene potestad para forzar el cierre de cualquier caja abierta de fechas anteriores (`es_huerfana = true`), registrando el autor del cierre, fecha/hora y motivo explicativo obligatorio.
- **Inmutabilidad y Auditoría:** La operación queda asentada de forma indeleble en `auditoria_sesiones` con el evento `CIERRE_FORZOSO_CAJA` y expira de inmediato los códigos PIN de autorización vinculados a dicha caja (`sp_expirar_pins_turno`).

### RN-TOR-03: Modalidad Dual de Cierre Forzoso
- **Modo 1 (Conteo Físico en Sede):** Permite al supervisor en sitio ingresar el desglose de billetes y monedas encontrados en la gaveta física. La diferencia resultante se imputa formalmente al arqueo del cajero ausente con tipo `CIERRE_FORZOSO_FISICO`.
- **Modo 2 (Cierre Contable de Emergencia):** Si no hay supervisor en sede, el Administrador cierra de oficio igualando el saldo final al saldo contable del sistema (diferencia S/ 0.00) con tipo `CIERRE_FORZOSO_SISTEMA`.

### RN-TOR-04: Desbloqueo Inmediato de Sucursal
- Una vez procesado el cierre forzoso, la sucursal queda liberada de forma inmediata de la restricción `RN-CAJ-05`, permitiendo que el nuevo personal abra la caja del día (`sp_aperturar_caja`) sin demoras operativas.

### RN-TOR-05: Unidivisa Estricta en Soles (PEN)
- Todos los cálculos de saldo en mano, techos de gaveta, arqueos de cierre y monitoreo de traslados de la Torre de Control operan invariablemente en Soles (PEN).

---

## 13. Reglas de Políticas y Parámetros Globales (2026-11-04 16:55:00-05:00)

### RN-PAR-01: Registro Diario de Tipo de Cambio Multi-Tenant
- **Cotizaciones Oficiales:** El Administrador o Supervisor fija diariamente las tasas de cambio de la empresa: T/C Compra (`compra numeric(10,4)`), T/C Venta (`venta numeric(10,4)`) y T/C Remesas (`tc_remesas numeric(10,4)`).
- **Consistencia Matemática:** La tasa de compra no puede exceder a la tasa de venta (`compra <= venta`).
- **Aislamiento Multi-Empresa:** Cada empresa gestiona su propia pizarra diaria de cotizaciones en la tabla `tipo_cambio_diario`, con clave única compuesta `(id_empresa, fecha)`.

### RN-PAR-02: Herencia Automática de Última Tasa con Alerta Preventiva
- **Continuidad de Ventanilla:** Si al inicio de la jornada el Administrador aún no ha cargado la tasa del día, las operaciones en USD no se bloquean; el sistema hereda automáticamente la última tasa vigente registrada en la empresa.
- **Trazabilidad Visual:** La interfaz de ventanilla y la pizarra de control presentan un indicador de advertencia (`es_del_dia = false`) señalando la fecha de origen de la cotización heredada hasta que se registre la tasa oficial de la jornada.

### RN-PAR-03: Tasa Oficial Bloqueada en Ventanilla y Desbloqueo por PIN
- **Protección de Tarifa:** En el formulario de emisión de remesas, el Tipo de Cambio se precarga bloqueado en modo de solo lectura. Queda prohibida la edición libre o manual por parte del cajero.
- **Excepción Autorizada:** Si se pacta una tasa preferencial por negociación especial, el cajero debe ingresar un código PIN de supervisor válido de 6 dígitos (`CAMBIO_TIPO_CAMBIO` o `GENERICO`) para desbloquear el campo. La transacción conserva el T/C final pactado en la cabecera de la remesa.

### RN-PAR-04: Matriz Unificada de Tarifas de Remesas en Soles (PEN) (2026-11-04 17:21:00-05:00)
- **Definición Unidivisa:** La matriz escalonada de comisiones de remesas se configura íntegramente en Soles (PEN) por empresa.
- **Evaluación Multidivisa:** En envíos pactados en Dólares (USD), el sistema convierte el monto a Soles utilizando el Tipo de Cambio oficial vigente para ubicar el tramo tarifario correspondiente, calcula la comisión en Soles y finalmente la reconvierte a Dólares con 2 decimales exactos.

### RN-PAR-05: Modalidades de Cálculo de Tarifario de Remesas (2026-11-04 17:21:00-05:00)
- **Modalidades Soportadas:** Cada tramo tarifario admite una de tres fórmulas de cobro:
  1. `FIJO`: Comisión fija monetaria en Soles (`comision_fija`).
  2. `PORCENTUAL`: Porcentaje sobre el monto del giro (`porcentaje`).
  3. `MIXTO`: Cargo base fijo más porcentaje sobre el giro (`comision_fija + monto * (porcentaje / 100)`).

### RN-PAR-06: Sugerencia Automática vs Flexibilidad de Negociación en Ventanilla (2026-11-04 17:21:00-05:00)
- **Cálculo Reactivo:** Al digitar el importe del giro, la ventanilla calcula y sugiere automáticamente la comisión de la matriz, desplegando la insignia `Sugerida (Matriz)`.
- **Flexibilidad de Negociación:** El cajero puede modificar libremente la comisión pactada con el cliente; el sistema conmuta la insignia a `Manual / Negociada` y habilita un botón para restablecer la tarifa calculada por la matriz cuando sea necesario.

### RN-PAR-07: Umbrales y Límites Operativos por PIN de Supervisor (2026-11-04 17:35:00-05:00)
- **Configuración por Empresa:** Se centraliza en la tabla `politicas_empresa` los topes máximos por operación para:
  1. Envíos de remesas (`max_monto_envio_remesa`).
  2. Pagos de remesas en ventanilla (`max_monto_pago_remesa`).
  3. Egresos manuales de caja (`max_monto_egreso_caja`).
  4. Transacciones de agente bancario (`max_monto_agente`).
  5. Margen de tolerancia de descuadre en cierre de caja (`tolerancia_descuadre_caja`).
- **Regla del Cero (Sin Límite):** Todo umbral fijado en `0.00` representa **SIN LÍMITE** (modo libre, sin requerir PIN).
- **Valores por Defecto:** Al crearse las políticas de una empresa, todos los umbrales se inicializan en `0.00` (sin límite).
- **Activación de Bloqueo Preventivo:** Cuando un umbral tiene un valor mayor a cero (`> 0.00`), cualquier operación en ventanilla que exceda dicho importe bloqueará la acción y exigirá la validación en vivo de un código PIN de supervisor de 6 dígitos emitido para la acción correspondiente (o `GENERICO`).

---

## 14. Módulo Gerencial y Flujo de Caja Efectivo Real (2026-11-06 17:15:00-05:00)

### RN-GER-01: Exclusividad de Acceso Administrativo
- El Módulo Gerencial y sus procedimientos analíticos son de uso exclusivo para usuarios con rol `ADMIN`. El acceso por operadores o cajeros regulares queda restringido tanto en interfaz como a nivel de base de datos (`fn_validar_token`).

### RN-GER-02: Consolidación Estricta en Moneda Nacional (PEN)
- La totalidad de saldos, ingresos, egresos y utilidades se consolidan en Soles (PEN) con 2 decimales exactos (`RN-FIN-01`). Las operaciones en USD se convierten según la tasa de cambio vigente de la jornada.

### RN-GER-03: Fórmulas Financieras de Flujo de Caja Real
- **Saldo Total:** Saldo Inicial + Total Ingresos de Caja - Total Egresos de Caja.
- **Efectivo Neto:** Saldo Total - Pasivo de Remesas Pendientes por Pagar en Sede.
- **Gastos Netos:** Total Egresos excluyendo entregas de remesas a clientes y traslados internos de efectivo entre sedes o agentes.
- **Utilidad por Sucursal:** Suma de comisiones de remesas captadas + utilidad de agentes corresponsales asignados + utilidad neta de cuentas asociadas.
- **Ingreso Pasivo:** Utilidad por Sucursal - Gastos Netos (margen de contribución real de la sede).

### RN-GER-04: Clasificación Analítica de Ingresos por Sucursal
- Estructura las 14 columnas de entrada de efectivo: `Saldo_Inicial`, `Importe` (remesas emitidas), `Cargo` (otros gastos cobrados), `Comision` (comisiones cobradas), y movimientos de caja clasificados según conceptos (`Ajustes`, `Recargas`, `Retiro Agte-Asoc`, `Traslado Efe Agte>>Sucu`, `Traslado Efe Sucu>>Sucu`, `Transf_Recibidas`, `Otros_Ing`), y el `Total_Ingreso` consolidado de la jornada.

### RN-GER-05: Clasificación Analítica de Gastos por Sucursal
- Estructura las 21 columnas de salidas de fondos de la sede: pasivo de `Pendientes`, `Entregas` (pago de giros en ventanilla), y gastos operativos desagregados (`Alimentacion`, `Utiles_Mante`, `Impuestos`, `Transporte`, `Letras_Bancos`, `Alquiler`, `Servicios`, `Viaticos`, `Imprevistos`, `Honors`, `Comision_Giros`, `Comision_Retiro`, `Giro_Bancos`, `Tras_Cta_Agte`, `Tras_Efec_Sucu`, `Tras_Efec_Agte`, `Otros`), y el `Total_Gastos` consolidado.

### RN-GER-06: Rendimiento y Metas Mensuales de Agentes Corresponsales (Bloque 2)
- Las metas mensuales de cada corresponsal bancario en número de transacciones (`meta_movimientos`) se gestionan en la tabla `metas_agente`.
- `Acumulado`: Conteo acumulativo de operaciones (`nro_movs`) del agente desde el día 1 del mes hasta la fecha de corte.
- `Diferencia`: $$\text{Diferencia} = \text{Acumulado} - \text{Meta}$$
- `Utilidad Agente`: $$\text{Utilidad Agente} = \text{Comision Atencion} - \text{Comision ITF} - \text{Otros Gastos} - \text{Gastos Agente}$$

### RN-GER-07: Movimientos de Cuentas Asociadas (Cuentas Empresa) (Bloque 2)
- Consolida las transacciones bancarias corporativas operadas por usuario y cuenta bancaria de empresa.
- `Comision_Telegiro`: Costo financiero cobrado por la entidad bancaria por el giro.
- `Utilidad Asociados`: $$\text{Utilidad} = \text{Comisiones de Servicio Giros} - \text{Comision Telegiro} - \text{Comision ITF} - \text{Otros Gastos} - \text{Gastos}$$



