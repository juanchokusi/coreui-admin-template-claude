# Bitácora de Planes de Implementación

## 2026-08-26 - Módulo de Recepción de Remesas (Plan Refactorizado)
### Objetivo
Construir la interfaz de usuario para la recepción de remesas de forma amigable. La interfaz incluirá una tabla con las operaciones del día y, en la misma vista, un área para registrar una nueva remesa con creación rápida de clientes integrada. Todo se desarrollará paso a paso para maximizar el aprendizaje en React.

*(...)*

## 2026-08-26 - Módulo de Recepción de Remesas (Plan Refactorizado con Offcanvas)
### Objetivo
Construir la interfaz de usuario para la recepción de remesas. La vista principal será una tabla con las operaciones del día y un botón de "Nueva Remesa" que **expandirá un panel a la derecha (Offcanvas)**, inicialmente invisible, para registrar una nueva remesa con creación rápida de clientes integrada. También se incluye un archivo SQL con 20 filas de ejemplo de remesas.

### Componentes de UI

#### `src/views/remesas/ReceptorRemesas.js`
- **Propósito:** Vista principal del módulo (Tabla y control del panel lateral).

#### `src/views/remesas/components/PanelNuevaRemesa.js`
- **Propósito:** Panel lateral derecho (`COffcanvas` de CoreUI) que contiene el formulario.

#### `src/views/remesas/components/TablaRemesasDia.js`
- **Propósito:** Mostrar el listado de remesas del día con columnas solicitadas.

#### `src/views/remesas/components/FormularioNuevaRemesa.js`
- **Propósito:** Orquestar el flujo de creación de una remesa dentro del panel lateral.

#### `src/views/clientes/components/BuscadorCliente.js`
- **Propósito:** Componente reutilizable para buscar clientes.

#### `src/views/clientes/components/ModalCreacionRapidaCliente.js`
- **Propósito:** Formulario rápido para registrar un cliente inexistente (DNI, Nombres, Apellidos, Teléfono, Nro de Cuenta).

### Base de Datos
- **`src/database/mock_data_remesas.sql`:** Script SQL con 20 filas de ejemplo para la tabla `remesas`.
