# Registro de Contexto Diario

## [2026-08-28]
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
