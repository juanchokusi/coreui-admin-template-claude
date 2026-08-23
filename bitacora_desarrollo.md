# Bitácora Histórica y Completa de Desarrollo (Proyecto RRHH)

Este documento registra cronológica e integralmente todas las conversaciones, requerimientos, planes de trabajo, conceptos de React aprendidos y resoluciones técnicas aplicadas al proyecto desde su inicio.

---

## ÍNDICE CRONOLÓGICO DE DESARROLLO

1.  **Fase 1: Diseño de Base de Datos y Creación de Sesión Única (Supabase/SQL)**
2.  **Fase 2: Interfaz de Login Premium con Filtros y Biometría Simulada (`Login.jsx`)**
3.  **Fase 3: Contexto de Perfil y Sucursal en Header/Sidebar (`useSession.js`)**
4.  **Fase 4: Enrutamiento Seguro y Guardia de Rutas Públicas (`PublicRoute.jsx`)**
5.  **Fase 5: Persistencia Segura y Control de Inactividad (sessionStorage & Keepalive)**
6.  **Fase 6: Configuración del Tiempo de Inactividad (ADMIN)**

---

## 1. Fase 1: Diseño de Base de Datos y Creación de Sesión Única (Supabase/SQL)

### A. Contexto y Requerimiento
Establecer un backend serverless altamente seguro en Supabase que gestione la autenticación de empleados y controle que un mismo empleado **no pueda tener dos sesiones iniciadas al mismo tiempo** (sesión única).

### B. Implementación Técnica (Base de Datos)
*   **Esquema SQL (`schema_RH.sql`)**:
    *   Definición de tabla `empleados` con campos críticos como `sesion_activa` (boolean), `sucursal_actual_id` (UUID), `codigo_empleado` y `numero_documento`.
    *   Definición de tabla `sesiones` que actúa como bitácora de auditoría (registra token UUID, id_empleado, id_sucursal, dirección IP, nombre de PC, fecha de ingreso y fecha de logout).
*   **Triggers de Seguridad**:
    *   `trg_02_validar_sesion_unica`: Se ejecuta antes de insertar en `sesiones`. Si el empleado ya tiene `sesion_activa = true`, aborta la transacción y lanza el error: *"El empleado ya tiene una sesión activa en otra sucursal. Debe cerrar sesión primero"*.
    *   `trg_03_marcar_sesion_activa`: Marca automáticamente al empleado como activo al iniciar sesión.
    *   `trg_marcar_sesion_inactiva`: Restablece los campos a `false`/`null` al marcar la sesión como inactiva (`activa = false`).
*   **Funciones RPC**:
    *   `sp_login_empleado`: Valida credenciales según el método y genera un token único.
    *   `sp_logout_empleado`: Cierra la sesión activa liberando al empleado.

---

## 2. Fase 2: Interfaz de Login Premium con Filtros y Biometría Simulada (`Login.jsx`)

### A. Contexto y Requerimiento
Construir una pantalla de autenticación amigable para el usuario que soporte los 3 métodos del backend (Código de empleado, DNI y Huella) con diseño moderno y validaciones estrictas.

### B. Implementación Técnica (Frontend)
1.  **Diseño Visual con Glassmorphism**: Tarjeta de login semitransparente (`backdrop-filter: blur`, borde blanco translúcido y sombras) sobre un fondo degradado profundo.
2.  **Validaciones estrictas en tiempo real**:
    *   El input de DNI solo admite números y un límite estricto de 8 caracteres.
    *   El input de Código de Empleado solo admite caracteres alfanuméricos sin espacios.
3.  **Simulación Biométrica (Huella)**: Se simuló la respuesta de un lector de huellas USB mediante un retardo controlado de 2 segundos usando `setTimeout`, deshabilitando el botón y mostrando un spinner.
4.  **Desbloqueo Manual de Sesión**: Se añadió soporte para capturar el error de sesión activa y mostrar el botón *"Liberar Sesión Activa"*, que permite al usuario forzar la desactivación en base de datos.

### C. Conceptos React Aprendidos
*   **Manejo de Formularios Controlados**: Sincronizar inputs usando el hook `useState`.
*   **Filtros de Entrada**: Limpiar e impedir la escritura de caracteres inválidos en el evento `onChange`.

---

## 3. Fase 3: Contexto de Perfil y Sucursal en Header/Sidebar (`useSession.js`)

### A. Contexto y Requerimiento
Al ingresar, el usuario debe ver el nombre de su empresa y sucursal activa en la barra superior (Header) y en la barra lateral (Sidebar), y sus datos personales en el perfil de usuario.

### B. Implementación Técnica
1.  **Creación del Hook `useSession.js`**: Abstrae y centraliza la persistencia del perfil de usuario y tokens, haciendo que los datos sean reactivos.
2.  **Pantalla de Selección de Sucursal (`SelectBranch.jsx`)**: Si el empleado tiene más de una sucursal permitida en la base de datos, se le presenta un listado visual para elegir una. Si solo tiene una, el sistema lo selecciona y redirige al dashboard de forma automática.
3.  **Modificación del Layout**:
    *   `AppSidebar.jsx`: Se añadió el nombre de la empresa y la sucursal seleccionada arriba de los menús de navegación.
    *   `AppHeader.jsx`: Se integró la visualización de la sucursal activa en la barra superior.
    *   `UserProfile.jsx`: Componente dinámico de perfil que lee la sesión del usuario directamente desde el Hook.

---

## 4. Fase 4: Enrutamiento Seguro y Guardia de Rutas Públicas (`PublicRoute.jsx`)

### A. Contexto y Requerimiento
Impedir accesos no autorizados a áreas administrativas y restringir la vista de Login/Registro a usuarios con sesión ya establecida.

### B. Implementación Técnica
1.  **Wrapper `PublicRoute.jsx`**: Evalúa si el cliente posee un token y una sucursal seleccionada para redirigirlo a `/dashboard`.
2.  **Resolución de bucles infinitos (useLocation)**:
    *   *Desafío*: Como `/select-branch` es técnicamente un paso intermedio donde se tiene token pero no sucursal, el componente de ruta pública intentaba redirigir infinitamente.
    *   *Solución*: Se usó el hook `useLocation` para verificar que si el usuario ya se encuentra en `/select-branch`, se suspenda la redirección y se permita la carga del componente hijo.
3.  **Mapeo en `App.jsx`**: Organización limpia del enrutador envolviendo los listados con `<PublicRoute>` y `<ProtectedRoute>`.

---

## 5. Fase 5: Persistencia Segura y Control de Inactividad (sessionStorage & Keepalive)

### A. Contexto y Requerimiento
Garantizar la seguridad de la cuenta al cerrar el navegador y evitar sesiones abiertas indefinidas por abandono de equipo.

### B. Implementación Técnica
1.  **Migración a `sessionStorage`**: Reemplazo de `localStorage` en todo el proyecto. Al cerrarse la pestaña del navegador, la sesión en el cliente es destruida de inmediato.
2.  **Cierre de sesión asíncrono en BD (`beforeunload`)**:
    *   Implementación de un listener del ciclo de vida del navegador en `App.jsx`.
    *   Llamada HTTP directa al RPC `sp_logout_empleado` usando `fetch` nativo con `{ keepalive: true }`. Esto garantiza el envío de la petición a Supabase aunque el proceso del navegador se esté destruyendo instantáneamente.
3.  **Temporizador de Inactividad (`InactivityTimeout.jsx`)**:
    *   Componente que escucha eventos de interacción física (`mousemove`, `keydown`, etc.).
    *   Mantenimiento de una referencia persistente a un timer de 10 minutos usando `useRef`. Si no se detecta interacción, ejecuta un logout forzado.

### C. Conceptos React Aprendidos
*   **Fugas de Memoria**: La importancia de retornar callbacks de desmontaje en `useEffect` para limpiar los `window.removeEventListener`.
*   **useRef**: Guardar referencias mutables de temporizadores que no gatillan renderizados adicionales en React.

---

## 6. Fase 6: Configuración del Tiempo de Inactividad (ADMIN)

### A. Contexto y Requerimiento
Permitir al rol administrador (`ADMIN`) modificar dinámicamente el tiempo de inactividad de la sesión de la aplicación mediante una ventana modal interactiva accesible directamente desde el Sidebar, aplicando los cambios inmediatamente.

### B. Implementación Técnica
1.  **Detección de Rol y Renderizado Condicional**:
    *   Se utilizó el rol expuesto por `useSession.js` para renderizar el ítem de Configuración en el menú lateral (`AppSidebar.jsx`) exclusivamente cuando `rol === 'ADMIN'`.
2.  **Integración de Ventana Modal (`CModal`)**:
    *   Se integraron componentes de CoreUI (`CModal`, `CModalHeader`, `CModalTitle`, `CModalBody`, `CFormInput`, etc.) en `AppSidebar.jsx` para recolectar el nuevo valor en minutos de forma amigable.
3.  **Sincronización Inmediata y Eventos Personalizados**:
    *   El nuevo tiempo límite se persiste en `localStorage` (para que permanezca configurable de forma global).
    *   Se emite un evento personalizado `inactivity-timeout-changed` utilizando el objeto global `window` (`window.dispatchEvent`).
    *   El componente global `InactivityTimeout.jsx` se suscribe a este evento y actualiza inmediatamente su estado interno y temporizador (`useEffect` y `TIMEOUT_IN_MS` recalculado).

### C. Conceptos React Aprendidos
*   **Renderizado Condicional Avanzado**: Filtrar dinámicamente arrays de navegación y renderizar componentes bajo condiciones lógicas basadas en roles de usuario.
*   **Eventos personalizados en el navegador**: Uso de `dispatchEvent` y `addEventListener` para intercomunicar componentes que no comparten una relación directa de padre-hijo (comunicación desacoplada).

---

## 7. Fase 7: Sidebar Dinámico desde la Base de Datos

### A. Contexto y Requerimiento
Reemplazar la barra de navegación lateral estática (`_nav.jsx`) por una estructura dinámica cargada desde la base de datos de Supabase basada en el rol del usuario conectado mediante el token de sesión.

### B. Implementación Técnica
1.  **Conexión con Supabase (`authService.js`)**:
    - Se implementó la llamada RPC `getMenuPorToken(token)` que invoca la función Postgres `fn_menu_por_token(p_token)` en Supabase.
2.  **Carga del menú lateral en el Sidebar (`AppSidebar.jsx`)**:
    - Se añadieron estados locales `menuItems` (para los ítems) y `loading` (para transiciones).
    - Un hook `useEffect` solicita y carga los elementos autorizados asíncronamente tan pronto como el `token` de sesión esté presente.
    - Se implementó un mapeador de iconos `iconMap` para transformar las cadenas de texto devueltas por la base de datos (por ejemplo, `LayoutDashboard`, `Building2`, `Users`, etc.) a componentes reales de CoreUI (`cilSpeedometer`, `cilBuilding`, `cilUser`, etc.).
    - Se reestructuró la función `getNavItems` para inyectar dinámicamente la opción especial de "Configuración" (sólo para `ADMIN`) al final de la colección cargada de la base de datos.

### C. Conceptos React Aprendidos
*   **Consumo de API con useEffect**: Cargar datos del servidor asíncronamente tras montar el componente.
*   **Mapeo de datos dinámicos**: Transformar arreglos de datos puros en colecciones de componentes reactivos JSX mediante `.map()`.
*   **Estados de carga**: Controlar la UX del usuario durante procesos asíncronos mediante banderas booleanas (`loading`).

### Corrección Adicional (Hotfix: Logout en Header)
Se solucionó un problema en [AppHeaderDropdown.jsx](file:///d:/Proys/coreui-admin-template-antigravity/src/components/header/AppHeaderDropdown.jsx) donde el cierre de sesión manual fallaba al intentar consumir credenciales obsoletas de `localStorage` y omitir la actualización del estado de React. Se corrigió para:
- Leer el `token` reactivo desde `session.token`.
- Invocar `session.logoutSession()` para limpiar `sessionStorage` y actualizar simultáneamente el estado del Hook de sesión para notificar instantáneamente a toda la interfaz.

### Corrección Adicional (Hotfix: Referencia de CNavItem en Sidebar)
Se corrigió un error de consola (`<CNavItem /> is using incorrect casing`) provocado por pasar el componente de navegación como una cadena de texto (`'CNavItem'`).
- Se importó `CNavItem` directamente desde `@coreui/react` en `AppSidebar.jsx`.
- Se actualizó el mapeador para que `component` reciba la referencia de la función/componente `CNavItem` de React, previniendo que el framework intente renderizar una etiqueta HTML nativa inválida en minúsculas.

### Agrupación Jerárquica del Sidebar (Submenús)
Se implementó soporte para submenús y grupos colapsables en la barra lateral de forma dinámica:
- **Base de Datos**: Se alteró la tabla `menu_opciones` para añadir `id_padre` autoreferenciado, clasificando las opciones bajo las cabeceras "Administración" y "Operaciones". Se actualizaron las funciones RPC `fn_menu_por_rol` y `fn_menu_por_token` para entregar los IDs jerárquicos.
- **React (`AppSidebar.jsx`)**: Se importó `CNavGroup` de `@coreui/react` y se diseñó la función auxiliar `buildMenuTree(flatList, iconMap)` que estructura la lista plana de la base de datos en un árbol en memoria, asignando automáticamente el componente `CNavGroup` a aquellos nodos cabecera con sub-ítems.

---

## 8. Fase 8: CRUD para opciones de menú y submenú (ADMIN)

### A. Contexto y Requerimiento
Implementar un módulo de administración completo que permita a los usuarios con rol `ADMIN` crear, editar, listar y eliminar opciones de menú y submenú. Debido a las políticas RLS y restricciones de seguridad de base de datos activas en el proyecto, las peticiones deben realizarse de manera segura a través de procedimientos almacenados con privilegios elevados.

### B. Implementación Técnica
1. **Base de Datos (Supabase/PostgreSQL)**:
   - Se crearon 3 funciones `SECURITY DEFINER` expuestas para ser consumidas a través de RPC:
     - `fn_listar_todas_opciones_menu(p_token)`: Recupera todas las opciones ordenadas jerárquicamente, asociando cada registro con un arreglo agregado de roles (`TEXT[]`) autorizados.
     - `sp_guardar_opcion_menu(...)`: Realiza la creación (inserción) o actualización de una opción de menú e inserta o elimina de forma transaccional sus asociaciones en `rol_menu_opcion`.
     - `sp_eliminar_opcion_menu(p_token, id)`: Elimina de forma segura la opción de menú.
2. **Servicio Frontend (`menuService.js`)**:
   - Se implementó un servicio de React para realizar las peticiones RPC a Supabase de manera desacoplada del UI.
3. **Enrutamiento y Sidebar (`AppSidebar.jsx` & `routes.js`)**:
   - Registro de la ruta en la dirección `/admin/menus`.
   - Inyección dinámica en el Sidebar para mostrar el acceso directo "Administrar Menú" al final de la barra lateral si el usuario es `ADMIN`.
4. **Vista de Interfaz (`MenuAdmin.jsx`)**:
   - Tabla interactiva que indenta los submenús agregando el prefijo visual `↳ ` y el estilo `ps-4 text-muted`.
   - Formulario modal que permite definir el código, nombre, ruta de navegación, orden, estado activo, menú padre (filtrado para evitar referencias circulares), icono visual y checkboxes para asociar múltiples roles autorizados.

5. **Corrección de Persistencia (Cierre Involuntario en Recargas)**:
   - Se removió el listener del evento `beforeunload` de `App.jsx` que desencadenaba llamadas HTTP de logout (`sp_logout_empleado`) al recargar/refrescar la página. De esta forma, la sesión en el cliente y la base de datos se mantienen reactivas tras actualizar la página web.

### C. Conceptos React Aprendidos
- **Formularios Controlados y Checkboxes Dinámicos**: Sincronizar un array de valores seleccionados en el estado local de React.
- **Relaciones de Datos y Evitación de Referencias Circulares**: Filtrado dinámico de arreglos para evitar que una opción se elija a sí misma como nodo padre.
- **Manejo de Eventos Globales y Ciclo de vida del Navegador**: El comportamiento y limitaciones del evento `beforeunload` en escenarios de recarga de página vs. cierre definitivo de pestaña/ventana.

---

## 9. Fase 9: Control de Sesión Única por PC (Validación de IP)

### A. Contexto y Requerimiento
Permitir a un empleado abrir múltiples sesiones en diferentes navegadores en la misma máquina física (misma dirección IP), pero impedir estrictamente que inicie sesión desde una PC diferente (dirección IP distinta) si ya posee una sesión activa.

### B. Implementación Técnica
Se modificaron los triggers de base de datos en [schema_RH.sql](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_RH.sql#L290-L360):
1. **Trigger `fn_validar_sesion_unica`**:
   - En lugar de evaluar simplemente si `sesion_activa = true`, ahora realiza un conteo de las sesiones activas del empleado en la tabla `sesiones` que provengan de una IP diferente (`ip_address != new.ip_address`).
   - Lanza la excepción y bloquea el login únicamente si se detecta actividad desde otra IP diferente.
2. **Trigger `fn_marcar_sesion_inactiva`**:
   - Al cerrar sesión en un navegador, el trigger verifica si quedan otras sesiones activas del mismo empleado en la tabla `sesiones`.
   - Solo desactiva la bandera `sesion_activa` a `false` en la tabla `empleados` cuando se cierra la última sesión activa del usuario (conteo = 0).

---

## 10. Fase 10: CRUD de Empleados Completo con Validaciones y Alertas de CoreUI

### A. Contexto y Requerimiento
Implementar un módulo de administración de empleados completo que gestione todos los campos de la tabla `empleados` (fecha de nacimiento, género, dirección, teléfono, email, cargo, fecha de ingreso, fecha de cese y salario) en el flujo de creación, edición y visualización. Las validaciones de campos (DNI, Código, Email, Salarios y Coherencia de Fechas) deben consumir utilidades del proyecto, y la retroalimentación de éxito/error se debe realizar a través de `CAlert` de CoreUI de forma interactiva.

### B. Implementación Técnica
1. **Base de Datos**: 
   - Recreación de `fn_listar_empleados_por_token` y `sp_guardar_empleado` para soportar y retornar la totalidad de columnas de datos generales.
   - Creación de la función `fn_listar_todas_sucursales_por_token` que devuelve las sucursales asignadas a la empresa del token, manteniendo el aislamiento multiempresa.
2. **Servicio (`employeeService.js`)**: Modificación de `guardarEmpleado` para mapear los 16 parámetros en la llamada RPC a Supabase.
3. **Validaciones**: Integración de validaciones centralizadas `isValidDNI`, `isValidEmployeeCode` e `isValidEmail` en `validaciones.js`. Validación adicional en frontend de coherencia de fechas (cese >= ingreso) y salario no negativo.
4. **Vista e Interfaz (`EmployeeAdmin.jsx`)**:
   - Rediseño del modal de edición de empleados en tres secciones claras: Información Personal, Información de Contacto e Información Laboral y Credenciales.
   - Integración de `CAlert` para mostrar mensajes de error y éxito dismissibles directamente dentro del componente y modales.

---

## 11. Fase 11: Carga de Avatar con Redimensionamiento Canvas y Supabase Storage

### A. Contexto y Requerimiento
Implementar la posibilidad de cargar una foto de perfil (avatar) para cada empleado. La imagen debe seleccionarse desde la PC, redimensionarse y recortarse en el cliente a un formato cuadrado de 128x128 píxeles (optimizando ancho de banda y almacenamiento), subirse a un bucket de Supabase Storage (`avatars`), persistir su URL en la base de datos y mostrarse tanto en el formulario como en el listado principal de la tabla de empleados.

### B. Implementación Técnica
1. **Almacenamiento (Supabase Storage)**: Configuración documentada del bucket `avatars` público con políticas RLS de lectura y escritura.
2. **Servicio (`storageService.js`)**: Implementación de la subida a Supabase Storage mediante el SDK y retorno de la URL pública.
3. **Componente (`AvatarUpload.jsx`)**:
   - Selector de archivos oculto con activador visual de cámara flotante.
   - Algoritmo de redimensionamiento con canvas y **recorte centrado** (center crop) a un cuadrado de 128x128 píxeles en formato JPEG (calidad 85%).
   - Spinner de carga integrado y manejo de errores.
4. **Integración (`EmployeeAdmin.jsx`)**:
   - Sustitución del campo de texto de URL de foto por el componente `<AvatarUpload />`.
   - Incorporación del avatar en miniatura en la tabla principal mediante `<CAvatar size="sm" />` al lado del nombre del empleado.
5. **Integración en Cabecera (`AppHeaderDropdown.jsx` y Auth)**:
   - Modificación de las funciones PostgreSQL `sp_login_empleado` y `fn_sesion_actual` en `schema_RH.sql` para que retornen el campo `foto_url` desde la base de datos al autenticar o recargar la sesión.
   - Sincronización del hook React `useSession.js` para capturar y almacenar `foto_url` en `sessionStorage` y en el estado global.
   - Actualización de la imagen del avatar del usuario logueado en la esquina superior derecha (`AppHeaderDropdown.jsx`) para renderizar de manera dinámica la foto del empleado logueado con fallback a la ilustración local estándar.

---

## 12. Fase 12: CRUD de Sucursales con Validaciones en Tiempo Real (ADMIN)

### A. Contexto y Requerimiento
Implementar un módulo de administración (CRUD) completo para gestionar las sucursales de la empresa. Se requiere el nuevo campo `codigo VARCHAR(10)`, control visual de validaciones en tiempo real para todos los campos de entrada mediante CoreUI y restricción de caracteres/longitud no válidos durante la escritura (como limitar el teléfono a solo dígitos y longitud máxima de 12).

### B. Implementación Técnica
1. **Base de Datos**:
   - Modificada la tabla `sucursales` para soportar la columna `codigo VARCHAR(10)`.
   - Implementadas las funciones RPC: `fn_listar_sucursales_crud`, `sp_guardar_sucursal` y `sp_desactivar_sucursal` en [`schema_RH.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/schema_RH.sql).
2. **Servicio (`branchService.js`)**: Creado el servicio frontend para interactuar con las RPC.
3. **Rutas**: Registrada la ruta `/sucursales` en [`routes.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/routes.js).
4. **Validaciones en Tiempo Real e Interrupción**:
   - Agregadas las utilidades `isPartial*` en [`validaciones.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/utils/validaciones.js) para controlar el código, nombre, dirección y número de teléfono (limitado a dígitos, entre 9 y 12).
   - Configurados los eventos `onChange` en [`BranchAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/BranchAdmin.jsx) para bloquear la entrada de caracteres que violen estas reglas sintácticas parciales en tiempo real.
   - Propiedades `invalid` y `feedbackInvalid` del componente `CFormInput` de CoreUI integradas para alertas visuales.

---

## 13. Fase 13: Refactorización del Modelo de Remesas para Supabase

### A. Contexto y Requerimiento
Refactorizar el archivo [`schema_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas.sql) (originalmente PostgreSQL puro con IDs secuenciales) para alinearlo con la arquitectura de [`schema_RH.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_RH.sql) (Supabase), e incorporar las reglas de negocio: recepción en Sucursal A, envío a Sucursal B, cobro exclusivo por beneficiario, envío a cuenta bancaria o billetera digital (Yape/Plin/SIP).

### B. Implementación Técnica
1. **Migración a UUID**: Reemplazados todos los `INTEGER GENERATED ALWAYS AS IDENTITY` y `BIGINT` por `UUID PRIMARY KEY DEFAULT gen_random_uuid()` en todas las tablas.
2. **Estados Simplificados**: Eliminados los ENUMs `estado_activo_inactivo` y `estado_activa_inactiva`, reemplazados por `BOOLEAN activo DEFAULT TRUE`.
3. **Auditoría Estándar**: Campos `fecha_creacion`/`fecha_registro` sustituidos por `created_at`/`updated_at TIMESTAMP NOT NULL DEFAULT NOW()`.
4. **Reglas de Negocio**:
   - `id_sucursal_origen` (Sucursal A) e `id_sucursal_destino` (Sucursal B) como FKs en `remesas`.
   - Tabla `billeteras_digitales` con `numero_telefono` y tipo (`YAPE`, `PLIN`, `SIP`).
   - Constraint `CHECK chk_remesa_destino_coherente` para garantizar coherencia entre `modo_entrega` y las columnas de destino.
   - Documentación de la regla "solo cobra el beneficiario" con consulta SQL de validación.

---

## 14. Fase 14: Control de Cajas, Gastos Operativos y Operaciones de Agente

### A. Contexto y Requerimiento
Modelar la gestión diaria de caja (apertura/cierre con saldos de efectivo y cuentas), las cuentas bancarias propias de la empresa, los gastos operativos (refrigerio, alquiler, transporte, limpieza) y las operaciones de depósito/retiro tipo "Agente Multibanco".

### B. Implementación Técnica
1. **Cuentas de la Empresa**:
   - Tabla `cuentas_empresa`: cuentas bancarias de la empresa en distintos bancos.
   - Tabla `sucursal_cuentas`: asignación de cuentas a sucursales específicas.
2. **Control de Caja**:
   - Tabla `cajas` con `saldo_apertura_efectivo`, `saldo_apertura_cuentas`, `saldo_cierre_*`, `diferencia_*` (sobrante/faltante) y estado `ABIERTA`/`CERRADA`.
   - Integración con `remesas` mediante `id_caja_registro` e `id_caja_pago`.
3. **Gastos Operativos**:
   - Tabla `movimientos_caja` con tipo `INGRESO`/`EGRESO`, concepto y referencia.
4. **Operaciones de Agente**:
   - Tabla `operaciones_agente` con tipos `DEPOSITO`/`RETIRO`, medio de pago `EFECTIVO`/`CUENTA_BANCARIA` y comisión del agente.

---

## 15. Fase 15: Agencia Multibancaria y Control Detallado de Saldos por Cuenta

### A. Contexto y Requerimiento
La empresa opera cajeros express de múltiples entidades bancarias (BCP, BBVA, Caja Municipal, etc.). Se requiere controlar el saldo individual de cada cuenta bancaria/cajero express por turno de caja.

### B. Implementación Técnica
1. **Tabla `cajas_saldos_cuenta`**: Desglose individual del saldo de apertura, cierre y diferencia por cada `id_cuenta_empresa` vinculada a una caja activa. Constraint `UNIQUE (id_caja, id_cuenta_empresa)`.
2. **Corrección de FK**: Actualizada la referencia `id_cuenta_bancaria_destino` en `remesas` para apuntar a `cuentas_clientes(id_cuenta_cliente)` (cambio de nombre de tabla realizado por el usuario).

---

## 16. Fase 16: Módulo de Facturación de Servicios de Remesas

### A. Contexto y Requerimiento
Modelar la emisión de comprobantes de pago (facturas, boletas, notas de crédito) por los servicios prestados por la empresa de remesas, alineado con la normativa tributaria peruana (SUNAT).

### B. Implementación Técnica
1. **ENUMs**: `tipo_comprobante` (`FACTURA`, `BOLETA`, `NOTA_CREDITO`) y `estado_comprobante` (`EMITIDO`, `ANULADO`).
2. **Tabla `series_comprobantes`**: Series por sucursal y tipo (ej. `F001`, `B001`, `NC01`) con `ultimo_numero` como correlativo secuencial. Constraint `UNIQUE (id_sucursal, tipo, serie)`.
3. **Tabla `comprobantes`**: Cabecera con snapshot fiscal del cliente (`cliente_tipo_doc`, `cliente_num_doc`, `cliente_nombre`, `cliente_direccion`), montos (`subtotal`, `igv` 18%, `total`), referencia a comprobante original para notas de crédito (`id_comprobante_ref`). Constraint `CHECK` para que solo las NC tengan referencia obligatoria.
4. **Tabla `comprobante_detalle`**: Líneas de detalle con trazabilidad hacia `remesas` u `operaciones_agente`, campos `descripcion`, `cantidad`, `precio_unitario`, `subtotal`.
5. **Regla de negocio documentada**: Emisión automática según tipo de documento del cliente (RUC → Factura, DNI/CE/Pasaporte → Boleta).
