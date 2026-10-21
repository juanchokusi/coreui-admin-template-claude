# Módulo: Bancos (Catálogo Maestro Financiero)

**Estado:** Operativo (Fase 1: Catálogo Maestro con Logotipos y Presets Vectoriales)  
**Ruta Frontend:** `/bancos`  
**Vista Principal:** [`src/views/admin/BancosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/BancosAdmin.jsx)  
**Componente Compartido:** [`src/components/common/LogoEntidad.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/LogoEntidad.jsx)  
**Servicios:** [`src/services/bancoServices.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/bancoServices.js)  
**Tablas BD:** `bancos`  
**Procedimientos Almacenados:** `sp_listar_bancos`, `sp_listar_bancos_activos`, `sp_guardar_banco`

---

## 1. Propósito y Alcance

Administrar el catálogo maestro de instituciones bancarias y financieras que operan en el país (BCP, BBVA, Interbank, Scotiabank, Banco de la Nación, BanBif, Pichincha, MiBanco, etc.). Provee soporte visual estandarizado con logotipos tanto para la administración de bancos como para la selección de agentes bancarios en ventanilla, cuentas corporativas y operaciones de remesas.

---

## 2. Reglas de Negocio Implementadas

1. **Catálogo Maestro Global (RN-NAT-01):** Los bancos son universales a nivel país y compartidos por todas las empresas y sucursales del sistema.
2. **Inmutabilidad:** No se permite eliminación física (`DELETE`) de bancos; se gestiona mediante baja lógica (`activo = false`).
3. **Persistencia y Compatibilidad de Logotipo:**
   - Columna `logo_url TEXT` en la tabla `bancos`.
   - Procedimientos almacenados actualizados con retrocompatibilidad (`p_logo_url TEXT DEFAULT NULL`).
   - Retorno automático de `logo_url` en `sp_listar_bancos` y `sp_listar_bancos_activos`.
   - Soporte para subida de logotipos a Supabase Storage (bucket `logos_bancos` con fallback a `logos_ticket`).
   - Soporte de presets vectoriales Data URI (SVG) integrados en el componente universal `LogoEntidad` para carga instantánea (0ms) sin dependencias externas.

---

## 3. Casuísticas y Mitigación de Fallos Técnicos

| Casuística / Excepción | Riesgo Técnico | Solución Implementada |
| :--- | :--- | :--- |
| **Optimización de imágenes** | Carga lenta y alto consumo de ancho de banda al listar múltiples bancos. | Compresión y redimensionamiento automático en cliente mediante HTML5 Canvas fijado a **128x128 px** a 92% calidad antes de subir a Storage. |
| **Falla de Red / URL Rota / 404** | Ícono de imagen rota en el navegador. | `LogoEntidad` con controlador `onError` conmuta automáticamente a presets vectoriales locales o a un avatar determinista con iniciales. |
| **Modo Oscuro (Dark Mode)** | Logos transparentes o que generan halo blanco residual. | Renderizado limpio `bg-transparent` y `p-0` por defecto sin aros blancos, adaptándose a la paleta grafito/oscura. |
| **Fallo en Bucket de Storage** | Falta de bucket `logos_bancos` en Supabase Storage. | Doble capa: intento en `logos_bancos` y fallback automático a `logos_ticket` con captura descriptiva de errores. |

---

## 4. Archivos Modificados e Implementados

- **Frontend:**
  - [`src/views/admin/BancosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/BancosAdmin.jsx): Interfaz ampliada a 2 columnas con previsualización en vivo (96px), botones de presets bancarios, optimización Canvas (128x128 px) y columna dedicada de Logo.
  - [`src/services/bancoServices.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/bancoServices.js): Soporte para `p_logo_url` y nuevo método `uploadBancoLogo` con fallback.
- **Base de Datos:**
  - [`src/database/migracion_bancos_logo.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/migracion_bancos_logo.sql): Script de migración con `ALTER TABLE bancos` y actualización de procedimientos.
  - [`src/database/funciones_remesas.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/funciones_remesas.sql): Funciones maestras sincronizadas (`sp_listar_bancos`, `sp_listar_bancos_activos`, `sp_guardar_banco`).
