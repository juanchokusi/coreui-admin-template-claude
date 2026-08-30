# Registro de Contexto Diario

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
