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
