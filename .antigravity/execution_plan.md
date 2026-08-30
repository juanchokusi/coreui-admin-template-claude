# Plan de Ejecución - Sistema de Remesas

## Tareas de la sesión actual (Gestión de Clientes - CRUD Completo)
- [x] 1. Crear el esquema de tabla base para AdminClientes.jsx y listar clientes (Límite 100).
- [x] 2. Modificar el esquema de BD (`clientes`) para soportar Personas Naturales y Jurídicas (Razón Social, ENUMs).
- [x] 3. Cambiar de CModal a COffcanvas (Sidebar) para el formulario principal.
- [x] 4. Extraer el formulario del sidebar a su propio componente (`SidebarCliente.jsx`).
- [/] 5. Conectar el botón guardar de `SidebarCliente.jsx` con Supabase (`crearCliente` / `actualizarCliente`).

## Tareas prioritarias para la siguiente sesión
1. Finalizar la lógica de guardado en `SidebarCliente.jsx` (recibir datos, validar y enviar al servicio de Supabase).
2. Desarrollar la **Fase 3**: Ampliar `SidebarCliente.jsx` para gestionar Billeteras Digitales y Cuentas Bancarias del cliente desde el mismo panel lateral.
3. Habilitar la búsqueda y filtrado en tiempo real en la tabla de `AdminClientes.jsx`.
