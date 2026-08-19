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
