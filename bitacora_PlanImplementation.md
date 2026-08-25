# Bitácora de Planes de Implementación (bitacora_PlanImplementation.md)

Este archivo registra cronológicamente los planes de implementación de cada funcionalidad añadida al proyecto.

---

## 1. Plan de Implementación: Configuración de Tiempo de Inactividad (ADMIN)

El objetivo es añadir una opción de "Configuración" en la barra lateral (Sidebar) visible únicamente para los usuarios con rol `ADMIN`. Al pulsar esta opción, se abrirá una ventana modal que permitirá modificar el tiempo de inactividad de la aplicación. Estos cambios deben aplicarse inmediatamente en la lógica de expiración de sesión.

### Conceptos de React a aprender/aplicar:
- **Renderizado condicional:** Mostrar el botón de Configuración solo si el rol del usuario es `ADMIN`.
- **Estado compartido / Eventos personalizados:** Comunicar el cambio del tiempo de inactividad al componente `InactivityTimeout` para que reinicie su timer con el nuevo valor inmediatamente.
- **Componentes modales de CoreUI:** Uso de `CModal` y componentes relacionados para crear la interfaz de configuración de forma limpia y moderna.

### Cambios Propuestos

#### Componente InactivityTimeout
- **Archivo:** `src/components/InactivityTimeout.jsx`
- **Modificación:** Leer el valor inicial del tiempo de inactividad desde `localStorage` (valor por defecto de 10 minutos). Escuchar un evento personalizado (`inactivity-timeout-changed`) para actualizar el estado local y reiniciar el temporizador inmediatamente sin recargar.

#### Componente AppSidebar
- **Archivo:** `src/components/AppSidebar.jsx`
- **Modificación:** Importar y usar `rol` de `useSession()`. Inyectar dinámicamente el ítem al final de la barra lateral controlado por renderizado condicional (`rol === 'ADMIN'`). Implementar la lógica del modal (`modalVisible`, `setModalVisible`) y renderizar el componente `CModal` de CoreUI directamente dentro de `AppSidebar`.

---

## 2. Plan de Implementación: Obtener Sidebar desde la Base de Datos

El objetivo es reemplazar la barra de navegación lateral estática (definida en `_nav.jsx`) por una estructura dinámica cuyas opciones y permisos se carguen directamente de la base de datos (Supabase) basándose en el token de sesión del usuario.

### Conceptos de React a aprender/aplicar:
- **Consumo de servicios asíncronos y efectos (`useEffect`):** Solicitar datos de menú tras montar el componente de forma segura una vez que esté presente el token.
- **Mapeo dinámico de datos (`Array.prototype.map`):** Iterar sobre colecciones de la base de datos y transformarlas en componentes JSX reactivos de CoreUI.
- **Manejo de estados de carga (`loading`):** Implementar transiciones fluidas de UI mientras la base de datos responde.

### Cambios Realizados

#### Servicio de Autenticación
- **Archivo:** [authService.js](file:///d:/Proys/coreui-admin-template-antigravity/src/services/authService.js)
- **Modificación:** Se añadió la función RPC `getMenuPorToken` para comunicarse con la función Postgres `fn_menu_por_token` de Supabase.

#### Componente AppSidebar
- **Archivo:** [AppSidebar.jsx](file:///d:/Proys/coreui-admin-template-antigravity/src/components/AppSidebar.jsx)
- **Modificación:** Se agregaron estados para almacenar el menú dinámico y su estado de carga. Se cargan los items asíncronamente en un `useEffect`. Mapea las opciones obtenidas de la base de datos a componentes `CNavItem` de CoreUI y asocia los nombres de iconos de la BD a iconos reales de CoreUI (`iconMap`). Se inyecta la opción especial "Configuración" sólo para administradores.

---

## 3. Plan de Implementación: Formato Personalizado de Submenús

El objetivo es personalizar visualmente los ítems anidados del sidebar (submenús) para establecer una clara jerarquía visual frente a las cabeceras del menú principal.

### Conceptos de React/CSS a aprender/aplicar:
- **Jerarquía tipográfica y de espacios**: Uso de `padding` y `font-size` para agrupar elementos a nivel cognitivo en interfaces de usuario.
- **Transiciones e interactividad (Micro-interacciones)**: Aplicar suavizado en las animaciones `:hover` mediante propiedades CSS (`transition` y `transform`/`padding`).

### Cambios Realizados

#### Estilos Globales
- **Archivo:** [style.scss](file:///d:/Proys/coreui-admin-template-antigravity/src/scss/style.scss)
- **Modificación:** Se agregaron reglas específicas para `.sidebar .nav-group-items .nav-link`. Se redujo la tipografía a `0.85rem`, se aumentó la indentación por defecto a `4.25rem` para denotar claramente la anidación y se configuró una micro-animación al hacer hover para incrementar el padding a `4.45rem` e iluminar ligeramente el fondo.

---

## 4. Plan de Implementación: CRUD de Administración de Menús y Submenús

El objetivo es implementar un CRUD que permita crear, leer, actualizar y eliminar opciones de menú y submenú en el sistema. Dado que el proyecto cuenta con seguridad RLS activada, utilizaremos funciones seguras `SECURITY DEFINER` en Supabase (PostgreSQL) para realizar las operaciones.

### Conceptos de React a aprender/aplicar:
- **Estructuración jerárquica de componentes y datos**: Trabajar con estructuras de árbol en React para representar menús y submenús.
- **Formularios con relaciones uno-a-muchos (roles)**: Manejar múltiples opciones (checkboxes) y sincronizar su estado con la base de datos de manera limpia.
- **Modularización de Servicios**: Separar la lógica de negocio y las consultas de la interfaz de usuario en archivos de servicio dedicados.

### Cambios Propuestos

#### Base de Datos (Supabase)
- **Archivo:** [schema_RH.sql](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_RH.sql)
- **Modificación:** Registrar las 3 nuevas funciones RPC con `SECURITY DEFINER` y sus permisos.

#### Servicio de Menú
- **Archivo:** [menuService.js](file:///d:/Proys/coreui-admin-template-antigravity/src/services/menuService.js)
- **Modificación:** Creación de funciones `getTodasLasOpciones`, `guardarOpcion` y `eliminarOpcion`.

#### Componente MenuAdmin
- **Archivo:** [MenuAdmin.jsx](file:///d:/Proys/coreui-admin-template-antigravity/src/views/admin/MenuAdmin.jsx)
- **Modificación:** Creación del componente de administración y su interfaz con tablas y modales.

#### Rutas
- **Archivo:** [routes.js](file:///d:/Proys/coreui-admin-template-antigravity/src/routes.js)
- **Modificación:** Registro de la ruta `/admin/menus`.

---

## 5. Plan de Implementación: CRUD de Empleados (ADMIN / SUPERVISOR)

El objetivo es implementar un módulo de administración completo (CRUD) para gestionar los empleados de la empresa, permitiendo listar, registrar, editar, desactivar y asignar sucursales a los trabajadores.

### Conceptos de React/SQL a aprender/aplicar:
- **Efectos y peticiones asíncronas (`useEffect`)**: Cargar datos del servidor al montar.
- **Formularios dinámicos controlados**: Capturar y validar campos como DNI y Código.
- **Asociaciones muchos-a-muchos (Sucursales)**: Manejar asignación múltiple de sucursales con checkboxes.
- **Seguridad RLS con RPC**: Exponer e invocar funciones seguras `SECURITY DEFINER` en PostgreSQL.

### Cambios Propuestos

#### Base de Datos (Supabase)
- **Archivo:** [schema_RH.sql](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_RH.sql)
- **Modificación:** Agregar la función RPC `fn_listar_todas_sucursales_por_token` para obtener todas las sucursales de la empresa asociadas al token.

#### Servicio de Empleados
- **Archivo:** [employeeService.js](file:///d:/Proys/coreui-admin-template-antigravity/src/services/employeeService.js)
- **Modificación:** Creación de las funciones del servicio CRUD (`listarEmpleados`, `guardarEmpleado`, `desactivarEmpleado`, `listarSucursalesEmpleado`, `asignarSucursales`, `listarTodasLasSucursales`).

#### Rutas
- **Archivo:** [routes.js](file:///d:/Proys/coreui-admin-template-antigravity/src/routes.js)
- **Modificación:** Registrar la ruta `/empleados`.

#### Vista de Administración
- **Archivo:** [EmployeeAdmin.jsx](file:///d:/Proys/coreui-admin-template-antigravity/src/views/admin/EmployeeAdmin.jsx)
- **Modificación:** Crear el componente de gestión de empleados usando tablas, modales y checkboxes de CoreUI.

---

## 6. Plan de Implementación: CRUD Completo de Empleados (ADMIN / SUPERVISOR)

El objetivo es expandir el CRUD de empleados a su versión completa, permitiendo gestionar campos adicionales como fecha de nacimiento, género, dirección, teléfono, email, cargo, fecha de ingreso, fecha de cese y salario.

### Conceptos de React/SQL a aprender/aplicar:
- **Estructuración y manejo de estados grandes (`useState`)**: Administrar formularios con más de 15 campos de forma ordenada.
- **Validación avanzada de tipos de entrada**: Validar correos electrónicos, salarios numéricos decimales y coherencia de fechas.

### Cambios Propuestos

#### Base de Datos (Supabase)
- **Archivo:** [schema_RH.sql](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_RH.sql)
- **Modificación:** Reemplazar `fn_listar_empleados_por_token` y `sp_guardar_empleado` para soportar y retornar todos los campos.

#### Servicio de Empleados
- **Archivo:** [employeeService.js](file:///d:/Proys/coreui-admin-template-antigravity/src/services/employeeService.js)
- **Modificación:** Actualizar la llamada a `sp_guardar_empleado` para enviar todos los nuevos parámetros.

#### Vista de Administración
- **Archivo:** [EmployeeAdmin.jsx](file:///d:/Proys/coreui-admin-template-antigravity/src/views/admin/EmployeeAdmin.jsx)
- **Modificación:** Expandir el estado `formData`, añadir validaciones avanzadas e incorporar campos adicionales en la interfaz del modal.

---

## 7. Plan de Implementación: CRUD de Sucursales (ADMIN / SUPERVISOR)

El objetivo es implementar un módulo de administración completo (CRUD) para gestionar las sucursales de la empresa, permitiendo listar, registrar, editar y desactivar locales de trabajo utilizando validaciones desde el frontend.

### Conceptos de React/SQL a aprender/aplicar:
- **Efectos y peticiones asíncronas (`useEffect`)**: Cargar datos desde Supabase al montar el componente.
- **Validaciones con Regex reutilizables**: Importar y aplicar validaciones de dirección, teléfono y código alfanumérico desde `validaciones.js`.
- **Eliminación lógica**: Actualizar el estado `activo = false` en lugar de borrar registros.

### Cambios Realizados

#### Base de Datos (Supabase)
- **Archivo:** [schema_RH.sql](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/schema_RH.sql)
- **Modificación:** Crear las funciones `fn_listar_sucursales_crud`, `sp_guardar_sucursal` y `sp_desactivar_sucursal` manejando el código de la sucursal como `VARCHAR(10)`.

#### Servicio de Sucursales
- **Archivo:** [branchService.js](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/branchService.js)
- **Modificación:** Definición de funciones del cliente RPC.

#### Rutas
- **Archivo:** [routes.js](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/routes.js)
- **Modificación:** Registrar la ruta `/sucursales`.

#### Vista de Administración
- **Archivo:** [BranchAdmin.jsx](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/BranchAdmin.jsx)
- **Modificación:** Interfaz interactiva de listado y modal de formulario con validaciones.

---

## 8. Plan de Implementación: CRUD de Empresas (ADMIN)

El objetivo es implementar un módulo de administración completo (CRUD) para gestionar las Empresas en la base de datos (Supabase) y visualizarlas en el panel frontend de React, similar al CRUD de sucursales ya implementado, y utilizando las validaciones de `utils/validaciones.js`.

### Conceptos de React/SQL a aprender/aplicar:
- **Reutilización de patrones de componentes**: Diseñar componentes consistentes en base a implementaciones de referencia (como `BranchAdmin.jsx`).
- **Validaciones Regex personalizadas**: Aplicar y extender validaciones del lado del cliente.
- **Seguridad en base de datos**: Diseñar funciones seguras e integrarlas en servicios.

### Cambios Propuestos

#### Base de Datos (Supabase)
- **Archivo:** [schema_RH.sql](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_RH.sql)
- **Modificación:** Agregar las funciones almacenadas `fn_listar_empresas_crud`, `sp_guardar_empresa` y `sp_desactivar_empresa` con `SECURITY DEFINER` y sus permisos `GRANT EXECUTE` correspondientes para el rol `anon`.

#### Servicio de Empresas (Frontend)
- **Archivo:** [companyService.js](file:///d:/Proys/coreui-admin-template-antigravity/src/services/companyService.js)
- **Modificación:** Crear el archivo de servicio que expondrá los métodos: `listarEmpresas`, `guardarEmpresa`, `desactivarEmpresa`.

#### Enrutamiento en React
- **Archivo:** [routes.js](file:///d:/Proys/coreui-admin-template-antigravity/src/routes.js)
- **Modificación:** Importar lazy `CompanyAdmin` y registrar la ruta protegida `/empresas`.

#### Vista de Administración de Empresas
- **Archivo:** [CompanyAdmin.jsx](file:///d:/Proys/coreui-admin-template-antigravity/src/views/admin/CompanyAdmin.jsx)
- **Modificación:** Crear el componente de gestión de empresas con su tabla y modal de formulario aplicando validaciones reutilizables.



---

## 8. Plan de Implementación: Refactorización de Remesas para Supabase y Alineación con RH

### Objetivo
Refactorizar `schema_remesas.sql` para Supabase, alineándolo con `schema_RH.sql` (UUIDs, auditorías, estados booleanos).

### Cambios Propuestos
1. **Tipos de Datos**: `UUID` para todas las PKs/FKs, `BOOLEAN` para estados activos/inactivos.
2. **Auditoría**: `created_at` / `updated_at` en todas las tablas.
3. **Reglas de Negocio**: Sucursal A (origen), Sucursal B (destino), solo cobra el beneficiario, envío a cuenta bancaria o billetera digital.
4. **Eliminación**: ENUMs redundantes `estado_activo_inactivo` y `estado_activa_inactiva`.

### Archivo Modificado
- [`schema_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas.sql)

---

## 9. Plan de Implementación: Control de Cajas, Cuentas Empresa y Operaciones de Agente

### Objetivo
Modelar apertura/cierre de caja, cuentas bancarias de la empresa, gastos operativos y operaciones de depósito/retiro del Agente.

### Tablas Propuestas
1. `cuentas_empresa` — Cuentas bancarias de la empresa en distintos bancos.
2. `sucursal_cuentas` — Tabla intermedia para asignar cuentas a sucursales.
3. `cajas` — Gestión diaria de apertura/cierre con saldos y diferencias.
4. `movimientos_caja` — Ingresos y egresos varios (refrigerio, alquiler, etc.).
5. `operaciones_agente` — Depósitos y retiros multibanco del Agente.
6. Integración en `remesas` con `id_caja_registro` e `id_caja_pago`.

### Archivo Modificado
- [`schema_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas.sql)

---

## 10. Plan de Implementación: Agencia Multibancaria y Control de Saldos por Cuenta

### Objetivo
Soportar cajeros express de múltiples bancos y controlar el saldo individual de cada cuenta por turno de caja.

### Tablas Propuestas
1. `cajas_saldos_cuenta` — Desglose de saldo de apertura, cierre y diferencia por cada cuenta bancaria/cajero express operado en un turno de caja.

### Correcciones
- FK `id_cuenta_bancaria_destino` en `remesas` actualizada para apuntar a `cuentas_clientes(id_cuenta_cliente)`.

### Archivo Modificado
- [`schema_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas.sql)

---

## 11. Plan de Implementación: Módulo de Facturación de Servicios de Remesas

### Objetivo
Modelar la emisión de comprobantes de pago (facturas, boletas, notas de crédito) por los servicios de la empresa de remesas, alineado con normativa tributaria peruana (SUNAT).

### Reglas de Negocio
- RUC → Factura; DNI/CE/Pasaporte → Boleta.
- Serie por sucursal y tipo de comprobante.
- Nota de crédito siempre referencia un comprobante original.
- Trazabilidad desde líneas de detalle hacia remesas u operaciones de agente.

### Tablas Propuestas
1. `series_comprobantes` — Series por sucursal y tipo (`F001`, `B001`, `NC01`).
2. `comprobantes` — Cabecera con snapshot fiscal, montos, IGV 18%, estado y referencia NC.
3. `comprobante_detalle` — Líneas con trazabilidad a `remesas` y `operaciones_agente`.

### Archivo Modificado
- [`schema_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas.sql)

---

## 12. Plan de Implementación: Modelo de Datos para Sistema de Remesas y Agencia Multibancaria v2 (Supabase)

Este documento detalla el plan de implementación actualizado del modelo Entidad-Relación (E-R) basado en los recientes ajustes del archivo `remesas_agencia_multibancaria_v2.md`. 

### Cambios Propuestos

A continuación se describen las nuevas entidades y ajustes:

#### Tipos ENUMs
* `estado_remesa`: ('REGISTRADA', 'EN_TRANSITO', 'PAGADA', 'ANULADA')
* `canal_cobro`: ('EFECTIVO', 'CUENTA_BANCARIA', 'BILLETERA_DIGITAL')
* `estado_caja`: ('ABIERTA', 'CERRADA')
* `naturaleza_movimiento`: ('INGRESO', 'EGRESO') 
* `modulo_transaccion`: ('AGENTE', 'CUENTA_EMPRESA', 'AMBOS') 
* `tipo_impacto_saldo`: ('EFECTIVO', 'CUENTA') 
* `medio_movimiento_caja`: ('EFECTIVO', 'CUENTA')
* `tipo_comprobante`: ('FACTURA', 'BOLETA', 'RECIBO')
* `estado_comprobante`: ('EMITIDO', 'ANULADO')

---

#### Módulos Comunes y Catálogos

* **`bancos`**: Catálogo de entidades bancarias.
* **`proveedores_billetera`**: Entidad para proveedores (Yape, Plin, SIP).
* **`clientes`**: Entidad para remitentes y beneficiarios de remesas.
* **`cuentas_cliente`**: Cuentas bancarias de los clientes.
* **`billeteras_digitales`**: Billeteras vinculadas a clientes.

---

#### Configuración Financiera Transversal

* **`tipos_transaccion`**: Entidad dinámica (catálogo) para configurar cómo se comporta operativamente cada concepto financiero en el sistema (naturaleza, impacto en saldo, etc.).

---

#### Módulo de Caja Diaria

* **`cajas`**: Registro de apertura y cierre de caja por turno.
* **`movimientos_caja`**: Detalle de cada ingreso/egreso físico o en cuenta.

---

#### Módulo de Cuentas Empresa y Asociados

* **`cuentas_empresa`**: Cuentas corporativas.
* **`turnos_cuenta_empresa`**: Asignación diaria de un asociado (empleado) a una cuenta empresa.
* **`movimientos_cuenta_empresa`**: Movimientos con la columna `naturaleza` de manera directa para desnormalización intencional.

---

#### Módulo de Agencia Multibancaria

* **`agentes_bancarios`**: Cuentas operativas asignadas como cajeros corresponsales.
* **`turnos_agente`**: Historial de aperturas/cierres diarios por agente.
* **`transacciones_agente`**: Operaciones registradas a través del agente, vinculadas a su tipo de transacción.

---

#### Módulo de Remesas

* **`remesas`**: Transacciones de giros con sucursales de origen y destino, remitentes y beneficiarios.

---

#### Módulo de Facturación y Numeración

* **`numeracion_comprobantes`**: Entidad para administrar los correlativos por empresa, sucursal y tipo.
* **`comprobantes`**: Comprobantes de pago vinculados a remesas o transacciones de agente.

---

### Modificaciones Consolidadas (Observaciones v2)

A partir de la iteración final (v2), se incorporaron las siguientes mejoras arquitectónicas implementadas en `schema_remesas_v2.sql`:

1. **Desacoplamiento de Clientes y RRHH:**
   - Se descartó el uso de la tabla de Empleados para gestionar clientes. En su lugar, se creó la entidad independiente `clientes`, permitiendo un manejo limpio y separado de usuarios externos (remitentes/beneficiarios) y la estructura de RRHH interna.
2. **Turnos de Operación (Agentes y Cuentas):**
   - Para las Cuentas de Empresa (asociados) y los Agentes Bancarios, se implementó un sistema de control por turnos diarios (`turnos_cuenta_empresa` y `turnos_agente`).
   - Esto permite registrar `saldo_inicial` y `saldo_final` por día y operador, manteniendo total trazabilidad de cierres contables al igual que con el módulo de caja.
3. **Catálogo Dinámico de Tipos de Transacción:**
   - Se descartaron los enums estáticos para operaciones.
   - Se creó la tabla `tipos_transaccion` como entidad maestra ("cerebro financiero"), la cual define de manera configurable si un movimiento impacta Agente/Cuenta, si mueve Efectivo/Cuenta y su naturaleza contable general (Ingreso/Egreso).
4. **Desnormalización Controlada en Movimientos:**
   - Se incluyó directamente la columna `naturaleza` (INGRESO / EGRESO) en las tablas operativas `movimientos_cuenta_empresa` y `transacciones_agente`.
   - Esta desnormalización intencional optimiza consultas financieras como sumatorias directas (`SUM(monto) WHERE naturaleza = 'INGRESO'`).
5. **Auditoría Completa:**
   - Todos los módulos incorporaron control estricto de auditoría (`created_by`, `updated_by`, `created_at`, `updated_at`), actualizados de forma automática vía triggers que enlazan con `fn_set_updated_at()`.

---

### Archivo Modificado
- [`schema_remesas_v2.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas_v2.sql)
