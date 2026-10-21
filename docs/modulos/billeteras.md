# Módulo: Billeteras Digitales

**Estado:** Operativo (Fase 1: Catálogo Maestro con Logotipos | Fase 2: Propagación en Remesas y Clientes)  
**Rutas Frontend:** `/billeteras`, `/remesas/recepcion`, `/clientes/gestion`  
**Vistas:** 
- [`src/views/admin/BilleterasAdmin.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/admin/BilleterasAdmin.jsx)
- [`src/views/remesas/componentes/FormularioNuevaRemesa.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/remesas/componentes/FormularioNuevaRemesa.jsx)
- [`src/views/remesas/componentes/ModalEditarRemesa.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/remesas/componentes/ModalEditarRemesa.jsx)
- [`src/views/remesas/componentes/TablaRemesasDia.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/remesas/componentes/TablaRemesasDia.jsx)
- [`src/views/clientes/componentes/SidebarCliente.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/clientes/componentes/SidebarCliente.jsx)
- [`src/components/common/LogoEntidad.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/LogoEntidad.jsx) (Universal)
- [`src/components/common/LogoBilletera.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/LogoBilletera.jsx) (Wrapper retrocompatible)
**Servicios:** [`src/services/billeteraServices.js`](file:///c:/Users/PC/Desktop/proyecto/src/services/billeteraServices.js)  
**Tablas BD:** `billeteras`, `billeteras_digitales`  
**Procedimientos Almacenados:** `sp_listar_billeteras`, `sp_listar_billeteras_activas`, `sp_guardar_billetera`, `sp_buscar_cliente`, `sp_buscar_clientes_por_nombre`, `sp_buscar_cliente_completo`, `sp_listar_clientes`

---

## 1. Propósito y Alcance

Administrar el catálogo maestro nacional de billeteras digitales (Yape, Plin, BIM, Agora, Tunki, etc.) disponibles como canales de cobro y liquidación en el sistema de remesas y operaciones corresponsales. Permite la identificación visual estandarizada mediante logotipos tanto para el operador en ventanilla como en el padrón de clientes y las tablas transaccionales.

---

## 2. Reglas de Negocio Implementadas

1. **Catálogo Maestro Global (RN-NAT-01):** Las billeteras son universales a nivel país (SBS / Perú) y son compartidas por todas las empresas del sistema.
2. **Inmutabilidad y Trazabilidad:** No se permite eliminación física (`DELETE`) de billeteras. Se gestiona mediante baja lógica (`activo = false`).
3. **Persistencia y Compatibilidad de Logotipo:**
   - Columna `logo_url TEXT` en la tabla `billeteras`.
   - Procedimientos almacenados retrocompatibles con parámetros por defecto (`p_logo_url TEXT DEFAULT NULL`).
   - Retorno automático de `logo_url` en todas las consultas de clientes (`sp_buscar_cliente`, `sp_buscar_clientes_por_nombre`, `sp_buscar_cliente_completo`, `sp_listar_clientes`).
   - Soporte para subida a Supabase Storage (bucket `logos_billeteras` con fallback a `logos_ticket`).
   - Soporte para Data URIs vectoriales (SVG) de carga instantánea (0ms) para billeteras peruanas estándar (Yape, Plin, BIM, Agora, Tunki).
   - Componente universal `LogoBilletera` con contenedor circular blanco (`bg-white shadow-sm`) que garantiza legibilidad 100% nítida en modo claro y oscuro.

---

## 3. Casuísticas y Mitigación de Fallos Técnicos

| Casuística / Excepción | Riesgo Técnico | Solución Implementada |
| :--- | :--- | :--- |
| **Imagen de gran tamaño o peso** | Consumo excesivo de ancho de banda y lentitud al listar tablas. | Redimensionamiento y compresión automática en el navegador mediante HTML5 Canvas (máx. 256x256 px a 92% calidad) antes de subir al servidor. |
| **Fallo de Red / URL Rota / 404** | Ícono de imagen rota en el navegador. | Componente `LogoBilletera` con controlador `onError` que conmuta automáticamente a los presets vectoriales SVG locales o al badge estilizado con iniciales / ícono `cilWallet`. |
| **Tema Oscuro (Dark Mode)** | Logos que generaban un marco/halo blanco indeseado en temas oscuros debido a `bg-white` y `p-1`. | Componente universal `LogoEntidad` (y wrapper retrocompatible `LogoBilletera`) con `variant="clean"` por defecto (`bg-transparent`, `p-0`), eliminación de aros blancos y badge adaptativo inteligente cuando se requiere contraste. |
| **Registros históricos sin logo_url** | Billeteras preexistentes en la base de datos sin columna logo asignada. | Detección inteligente por nombre comercial (`getPresetLogoByNombre`): si `logo_url` es null, detecta automáticamente 'YAPE', 'PLIN', 'BIM', 'AGORA' o 'TUNKI' y despliega el logotipo oficial. |
| **Fallo en Storage / Falta de Bucket** | Error al guardar la billetera por falla de permisos en Storage. | Doble capa: intento en `logos_billeteras`, fallback a `logos_ticket` y captura de error descriptivo en la interfaz para no dejar colgado el formulario. |
| **Preservación de Firma RPC en BD** | Error `cannot change return type of existing function` en PostgreSQL. | Script de migración con `DROP FUNCTION IF EXISTS` y recreación garantizando la firma con 5 argumentos y retrocompatibilidad. |

---

## 4. Archivos Modificados e Implementados

- **Componente Reutilizable Universal:**
  - [`src/components/common/LogoBilletera.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/components/common/LogoBilletera.jsx): Componente centralizado de renderizado de logotipos con presets SVG, fallbacks y temas.
- **Base de Datos:**
  - [`src/database/migracion_billeteras_logo.sql`](file:///c:/Users/PC/Desktop/proyecto/src/database/migracion_billeteras_logo.sql): Script integral de migración (Fase 1 + Fase 2) para aplicar en Supabase SQL Editor.
  - [`src/database/schema_remesas.sql`](file:///c:/Users/PC/Desktop/proyecto/src/database/schema_remesas.sql): DDL de `billeteras` con `logo_url`.
  - [`src/database/funciones_remesas.sql`](file:///c:/Users/PC/Desktop/proyecto/src/database/funciones_remesas.sql): Actualización de `sp_listar_billeteras`, `sp_listar_billeteras_activas`, `sp_guardar_billetera`, `sp_buscar_cliente`, `sp_buscar_clientes_por_nombre`, `sp_buscar_cliente_completo`, `sp_listar_clientes`.
- **Servicios:**
  - [`src/services/billeteraServices.js`](file:///c:/Users/PC/Desktop/proyecto/src/services/billeteraServices.js): Integración de `p_logo_url` y función de subida `uploadBilleteraLogo`.
- **Frontend / Vistas:**
  - [`src/views/admin/BilleterasAdmin.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/admin/BilleterasAdmin.jsx): Columna de logo en tabla, selector de archivo con canvas resize, presets peruanos, botón para remover logo y preview en vivo.
  - [`src/views/remesas/componentes/FormularioNuevaRemesa.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/remesas/componentes/FormularioNuevaRemesa.jsx): Visualización del logotipo en los métodos de cobro seleccionables y en la ficha de beneficiario confirmado.
  - [`src/views/remesas/componentes/ModalEditarRemesa.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/remesas/componentes/ModalEditarRemesa.jsx): Previsualización dinámica del logo de la billetera al editar canal de cobro.
  - [`src/views/remesas/componentes/TablaRemesasDia.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/remesas/componentes/TablaRemesasDia.jsx): Renderizado del logotipo en la columna "Canal Cobro".
  - [`src/views/clientes/componentes/SidebarCliente.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/clientes/componentes/SidebarCliente.jsx): Logotipo en la lista de billeteras del cliente y en el registro interactivo.
  - [`src/views/clientes/componentes/ModalCreacionRapidaClientes.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/clientes/componentes/ModalCreacionRapidaClientes.jsx): Logotipo en las billeteras del modal rápido de clientes.

---

## 5. Pruebas Realizadas

- [x] **Compilación de Producción:** Ejecución exitosa de `npm run build` con Vite (`exit code 0`).
- [x] **Inspección de Bundling:** Generación de chunk `LogoBilletera-Cpe_zVDl.js` compartido entre todas las rutas hijas.
- [x] **Retrocompatibilidad:** Billeteras preexistentes sin URL explícita renderizan automáticamente el logo vectorial gracias a la detección de nombres (`YAPE`, `PLIN`, etc.).

---

## 6. Recomendación de Base de Datos para Próxima Sesión

- **Restricción de Unicidad Telefónica:** Modificar la restricción en `billeteras_digitales` de `UNIQUE(numero_telefono)` a `UNIQUE(id_billetera, numero_telefono)` para permitir que un mismo cliente tenga Yape y Plin simultáneamente asociados al mismo número de teléfono celular.
