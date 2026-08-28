# Plan de Ejecución - Sistema de Remesas

## Tareas de la sesión actual (Creación Rápida de Clientes)
- [x] 1. Agregar función `fn_crear_cliente_rapido` en BD
- [x] 2. Refactorizar `ModalCreacionRapidaClientes` (Importar validaciones y validación parcial en onChange)
- [x] 3. Refactorizar `ModalCreacionRapidaClientes` (Manejar validaciones en handleGuardar y errores con `CAlert`)
- [/] 4. Refactorizar `ModalCreacionRapidaClientes` (Conectar con servicio asíncrono y manejar estado de carga)
- [ ] 5. Probar la creación rápida de cliente

## Tareas prioritarias para la siguiente sesión
1. Finalizar la conexión del `ModalCreacionRapidaClientes` con el servicio asíncrono `crearClienteRapido` implementando el estado de `cargando` y ejecutando la solicitud.
2. Probar la inserción completa desde la interfaz y verificar que retorne el UUID en Supabase.
3. Actualizar `BuscadorCliente.jsx` para que reaccione al nuevo cliente creado.
