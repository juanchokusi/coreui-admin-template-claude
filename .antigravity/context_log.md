# Registro de Contexto Diario

## [2026-10-08] (Sesión Actual)
- **Cambios implementados**:
  - Se modificó `schema_remesas.sql` agregando `APERTURA_TURNO` al enum `tipo_arqueo`.
  - Se crearon funciones `fn_obtener_ultimo_saldo_agente` y `fn_obtener_ultimo_saldo_cuenta` en SQL para el arrastre de saldos.
  - Se creó y completó el layout de `AperturaCaja.jsx` con el estado `denominaciones` y el cálculo automático de `totalArqueo`.
- **Decisiones técnicas/arquitectónicas**:
  - Se utilizó un único estado `denominaciones` (objeto) para manejar múltiples inputs de forma dinámica usando `[name]: value`, reduciendo redundancia.
  - El cálculo del total se hace de forma "derivada" en cada render, sin requerir un estado separado para el total, evitando desfases.
- **Bloqueos/Advertencias**:
  - Ninguno. La interfaz ya muestra el totalizador sumando billetes y monedas.
- **Punto de partida exacto para mañana**:
  - Iniciar la **Fase 4**: Conectar el formulario de Apertura de Caja con Supabase para registrar el arqueo en BD, validando discrepancias con el cierre del día anterior.

## [2026-10-05] (Sesión Anterior)
### Resumen Arquitectónico (Guía para SPs y Frontend)

**1. Desacoplamiento de Cuentas Empresa (`transacciones_cuenta_empresa`)**
- *Cambio:* Se reemplazó la FK `id_saldo_cuenta` por `id_cuenta_empresa`. Se renombraron las columnas de auditoría a `updated_by` y `updated_at`.
- *Motivo:* Las transacciones corporativas fluyen 24/7. Ligarlas a un "saldo diario" bloqueaba la operativa si no se había hecho la apertura/cierre nocturno de la cuenta.
- *Impacto en SP/Frontend:* Los SPs de registro (egresos/ingresos) ahora apuntan directo al `id_cuenta_empresa`.

**2. Trazabilidad de Pagos en Efectivo (`movimientos_caja`)**
- *Cambio:* Se agregó la FK `id_remesa`.
- *Motivo:* El pago total de una remesa en efectivo generaba un registro en caja, pero no tenía una relación formal para saber a qué remesa exacta pertenecía el billete entregado.
- *Impacto en SP/Frontend:* Al registrar un pago total en efectivo, el SP debe poblar la columna `id_remesa` dentro del `INSERT` a `movimientos_caja`.

**3. Soporte Multicanal para Pagos Fraccionados (`remesas_fracciones`)**
- *Cambio:* Se agregaron las FKs `id_transaccion_cuenta` e `id_transaccion_agente`.
- *Motivo:* Antes, el modelo forzaba a que todo pago fraccionado (en partes) fuera exclusivamente en efectivo.
- *Impacto en SP/Frontend:* El Frontend ahora puede ofrecer "Transferencia" o "Agente/Yape" al cobrar una fracción. El SP correspondiente registrará el egreso y guardará el ID de la transacción en la fracción.

**4. Cabecera Enriquecida para Reversos y Multi-divisa (`remesas`)**
- *Cambio:* Se añadieron `origen_pago` (ENUM), `otros_gastos` (NUMERIC), `moneda_pago` (VARCHAR), `tipo_cambio` (NUMERIC). `observacion` pasó a ser `TEXT`.
- *Motivo:*
  - *Origen:* Para saber de un vistazo si la plata salió de la caja física, la corporativa o el agente.
  - *Divisas y Gastos:* Permite cobrar tarifas extras de bancos/plazas y liquidar remesas en una moneda diferente registrando la tasa pactada exactita.
  - *Reversos (Bounces):* Al rebotar una transferencia, no hacemos `DELETE`. El SP deberá insertar un contra-asiento de `INGRESO`, regresar el estado a `REGISTRADA` y concatenar todo el log del error en `observacion` (de ahí que sea `TEXT`).
- *Impacto en SP/Frontend:* Los formularios de envío/pago deben incluir (opcionalmente) inputs para tipo de cambio y otros gastos. Los SPs de reversos deben programar la lógica del contra-asiento y la auditoría.

## [2026-08-30] (Sesión Actual)
- **Cambios implementados**:
  - Se reconstruyó `ModalCreacionRapidaClientes.jsx` transformándolo de un formulario básico a uno completo que soporta distintos tipos de documento.
  - Se agregaron validaciones en tiempo real para todos los campos (DNI, RUC, cuentas, billeteras, dígito verificador) utilizando funciones `isPartial...`.
  - Se implementó una interfaz dinámica dentro del modal para agregar múltiples Billeteras Digitales y Cuentas Bancarias iterando sobre arreglos locales.
  - Se actualizó el envío de datos conectándolo con el SP completo `sp_guardar_cliente_completo`.
  - Se modificó `BuscadorCliente.jsx` para que reciba el objeto completo simulado desde el modal y pueda autoseleccionar y mostrar los datos del cliente recién creado (incluyendo sus selects de billeteras/cuentas).
- **Decisiones técnicas/arquitectónicas**:
  - En lugar de realizar una nueva consulta a la BD al crear un cliente rápidamente, se optó por construir el objeto del cliente con los estados locales y un ID temporal/devuelto, optimizando la comunicación hijo-padre y evitando latencia innecesaria.
  - Se decidió no duplicar validaciones asíncronas pesadas, sino apoyar fuertemente el input con Regex parciales en tiempo real.
- **Bloqueos/Advertencias**:
  - Se identificó y resolvió un error común de React (`ReferenceError`) donde la aplicación colapsa (pantalla blanca) por mantener referencias a variables de estado (`nroCuenta`) que habían sido eliminadas.
- **Punto de partida exacto para mañana**:
  - Retomar el flujo en `AdminClientes.jsx`, específicamente implementando el guardado final en `SidebarCliente.jsx` (que usa una estructura idéntica a la que acabamos de terminar) y dotando a la tabla principal de funcionalidades reales (búsqueda y edición).

## [2026-08-28] (Sesión Noche)
- **Cambios implementados**:
  - Se completó la integración del Modal de Creación Rápida con Supabase (CSpinner, try/catch, validaciones).
  - Se modificó la BD (usando ALTER TABLE) para añadir el tipo `tipo_cliente_enum` y campos para clientes B2B (razón social, nombre comercial) haciendo opcionales los nombres.
  - Se configuró la vista base del CRUD completo de Clientes (`AdminClientes.jsx`) obteniendo los primeros 100 registros.
  - Se extrajo la lógica del formulario lateral a un componente independiente `SidebarCliente.jsx` (basado en `COffcanvas`).
  - Se configuró `.eslintrc` (`eslint.config.mjs`) para silenciar errores bloqueantes de Prettier durante el desarrollo.
- **Decisiones técnicas/arquitectónicas**:
  - El formulario principal de Clientes será un Sidebar lateral deslizable (`COffcanvas`) en lugar de un Modal, para disponer de más espacio vertical cuando se integren cuentas y billeteras.
  - Componentización: `SidebarCliente.jsx` gestiona su estado de campos internamente de forma dinámica dependiendo del tipo de cliente (NATURAL / JURIDICA).
- **Bloqueos/Advertencias**:
  - La interfaz base del Sidebar ya está lista pero el botón "Guardar" aún no ejecuta las funciones del backend.
- **Punto de partida exacto para mañana**:
  - Arrancar desarrollando la lógica de guardado dentro de `SidebarCliente.jsx`, validar su inserción correcta en BD y luego proceder con la **Fase 3** (Agregar lista de billeteras y cuentas bancarias al final de ese mismo sidebar).

## [2026-08-28] (Sesión Tarde)
- **Cambios implementados**:
  - Se agregó la función `fn_crear_cliente_rapido` en el script SQL para insertar clientes de manera atómica con sus billeteras o cuentas.
  - Se implementaron validaciones en tiempo real (onChange) en `ModalCreacionRapidaClientes` usando funciones como `isPartialDNI`.
  - Se implementaron validaciones estrictas (on submit) mostrando alertas nativas de CoreUI (`CAlert`).
  - Se creó el servicio `crearClienteRapido` en `clientesService.jsx` para hacer la llamada RPC a Supabase.
- **Decisiones técnicas**:
  - Se separó el campo `nombre` en `nombres` y `apellidos` en el Frontend para coincidir con la BD.
  - El teléfono y cuenta son opcionales en el modal, si no se proporcionan no se hace insert a las tablas secundarias (manejado en BD).
  - Los mensajes de validación y de BD ahora actualizan el estado local de React, evitando depender del navegador (`alert`).
- **Bloqueos/Advertencias**:
  - La interfaz aún no cuenta con un selector de Banco, por lo que las billeteras y cuentas se envían con `id_banco` null por defecto. Habrá que agregarlo más adelante si se requiere usar la BD estrictamente.
- **Punto de partida exacto para mañana**:
  - El usuario debe terminar de implementar la llamada asíncrona (`await crearClienteRapido(...)`) dentro de la función `handleGuardar` del `ModalCreacionRapidaClientes.jsx`, y añadir el manejo del estado `cargando` a los botones del modal, tal cual se detalló en el último paso de la guía de React.
