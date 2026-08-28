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

## 2026-08-27 - Mejoras en Búsqueda de Clientes y Selección de Destino
### Objetivo
Actualizar la función de búsqueda para traer el nombre del banco (abreviatura) junto con las cuentas/billeteras. Refinar el componente `BuscadorCliente` para mostrar solo las opciones relevantes según el tipo de búsqueda, e incluir un selector para la sucursal de destino en el formulario de remesas.

### Cambios Propuestos
1. **Base de datos (`sp_echema_remesas_v2.sql`)**: Modificar el `json_agg` para que haga `JOIN` con la tabla `bancos` y devuelva la `abreviatura`.
2. **Frontend (`BuscadorCliente.jsx`)**: Añadir lógica para que dependiendo de `tipoBusqueda` se muestre o esconda el `<CFormSelect>` de billetera/cuenta y se concatene la abreviatura.
3. **Frontend (`FormularioNuevaRemesa.jsx`)**: Importar `branchService`, cargar sucursales en `useEffect`, excluir la de origen, y pintarlas en un nuevo campo para indicar el destino.

## 2026-08-27 - Habilitar Registro de Remesas
### Objetivo
Crear el flujo completo para guardar una nueva remesa desde el formulario React hacia la base de datos Supabase, validando la sesión del usuario que la registra.
### Cambios Propuestos
1. **Base de datos**: Añadir `comision` a la tabla `remesas`. Crear el procedimiento almacenado `sp_guardar_remesa` que valide el token y haga el insert.
2. **Servicio (`remesasService.js`)**: Crear el servicio frontend para consumir el SP.
3. **Frontend (`FormularioNuevaRemesa.jsx`)**: Conectar el evento `onSubmit` del formulario al servicio pasándole todos los datos estructurados.

## 2026-08-27 - Integración de Tabla de Remesas
### Objetivo
Reemplazar los datos simulados en `TablaRemesasDia.jsx` por los reales y que la tabla se recargue automáticamente tras guardar una remesa.
### Cambios Propuestos
1. **Base de Datos**: SP `fn_listar_remesas_dia` que junta `remesas`, `clientes` y `sucursales`.
2. **Servicio (`remesasService.js`)**: Método `listarRemesasDelDia(token)`.
3. **Frontend (`ReceptorRemesas.jsx` y `TablaRemesasDia.jsx`)**: Uso de `refreshKey` para gatillar un `useEffect` que recargue los datos cuando el `FormularioNuevaRemesa` termine de grabar.
