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


