# Módulo: Agencia Multibancaria (Agentes Corresponsales)

**Estado:** Parcial (Administración 100% | Operaciones en ventanilla pendiente)  
**Rutas Frontend:** `/agentes-bancarios`, `/asignaciones`, `/caja/operaciones-agente`  
**Vistas:** [`AgentesBancariosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/AgentesBancariosAdmin.jsx), [`AsignacionesAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/AsignacionesAdmin.jsx), [`Blank.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/pages/blank/Blank.jsx)  
**Servicio Principal:** [`src/services/agenteBancarioService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/agenteBancarioService.js)  
**Tablas BD:** `agentes_bancarios`, `turnos_agente`, `transacciones_agente`, `asignacion_agentes_sucursales`

---

## 1. Propósito y Alcance

Permitir a las sucursales operar como puntos de atención corresponsal de múltiples entidades bancarias (BCP, BBVA, Interbank, Cajas Municipales, etc.), manteniendo el control de los saldos iniciales y finales de cada agente, así como el registro de depósitos, retiros y pagos de servicios.

---

## 2. Estructura de Datos y Modelo de Turnos

A nivel de base de datos (`schema_remesas.sql`), el módulo está concebido con el siguiente modelo:

1. **Catálogo Maestro (`agentes_bancarios`):** Nombre del agente, entidad bancaria asociada (`id_banco`), empresa propietaria y número de terminal/cuenta.
2. **Asignación a Sucursales (`asignacion_agentes_sucursales`):** Permite reasignar terminales POS o agentes a diferentes sucursales físicas según la demanda operativa.
3. **Control por Turnos (`turnos_agente`):** Cada operador debe aperturar el turno del agente bancario con un `saldo_inicial` (con arrastre automático del saldo final previo) y cerrarlo con el `saldo_final` al culminar su jornada.
4. **Transacciones de Agente (`transacciones_agente`):** Registra cada movimiento (depósito, retiro, recaudación) clasificándolo por su tipo (`id_tipo_transaccion`) y desnormalizando la columna `naturaleza` (`INGRESO` o `EGRESO`) para acelerar balances contables.

---

## 3. Estado Actual de Implementación

- [x] CRUD de Agentes Bancarios en el panel de administración (`AgentesBancariosAdmin.jsx`).
- [x] Procedimientos de base de datos para listar y guardar agentes (`sp_listar_agentes_bancarios`, `sp_guardar_agente_bancario`).
- [x] Integración de logotipos bancarios vectoriales y remotos con fallback en la tabla de agentes.
- [x] Asignación de agentes a sucursales en `AsignacionesAdmin.jsx`.
- [ ] **Pendiente:** Construir la interfaz de ventanilla para el Cajero (`/caja/operaciones-agente`) que permita:
  - Aperturar turno del agente con confirmación de saldo.
  - Registrar operaciones de terceros (depósito, retiro, pago de servicios).
  - Efectuar traslados de saldo entre agentes o hacia la caja física.
  - Cierre y arqueo del turno del agente.

---

## 4. Visualización de Logotipos Bancarios en Catálogo de Agentes

### 4.1. Propósito y Alcance
Unificar la experiencia visual y ergonomía en el catálogo de agentes bancarios ([`AgentesBancariosAdmin.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/admin/AgentesBancariosAdmin.jsx)), renderizando el logotipo bancario junto a la abreviatura del banco con soporte completo para logotipos personalizados en Storage, presets vectoriales y fallbacks en memoria.

### 4.2. Reglas de Negocio y Presentación Acordadas
- **RN-AG-LOGO-01 (Formato Visual Compacto):** Logotipo circular (`shape="circle"`, tamaño `28px`) alineado a la izquierda de la abreviatura del banco en negrita (`fw-semibold`).
- **RN-AG-LOGO-02 (Compatibilidad de Búsqueda y Exportación):** El selector de la columna se define como `row.banco_abreviatura || row.banco_nombre` para que la búsqueda y exportación sigan siendo cadenas limpias sin etiquetas HTML.
- **RN-AG-LOGO-03 (Resiliencia y Multicapa de Fallback):**
  1. Si `sp_listar_agentes_bancarios` devuelve `banco_logo_url`, se utiliza prioritariamente.
  2. Si `banco_logo_url` es nulo o la migración está pendiente en Supabase, se resuelve en memoria con el catálogo de bancos cargado en el componente (`bancos.find(b => b.id_banco === row.id_banco)?.logo_url`).
  3. Si no existe URL física o falla la red, el componente [`LogoEntidad`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/LogoEntidad.jsx) recurre automáticamente a los presets vectoriales SVG locales (BCP, BBVA, Interbank, Scotiabank, Banco de la Nación, BanBif, Pichincha, MiBanco).
  4. En última instancia, genera un avatar circular con iniciales sobre fondo determinista.

### 4.3. Cambios Implementados
- **Base de Datos:**
  - Creado el script de migración [`src/database/actualizar_fn_agentes_bancarios_logo.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/actualizar_fn_agentes_bancarios_logo.sql) actualizando `sp_listar_agentes_bancarios` para incluir `b.logo_url AS banco_logo_url`.
  - Actualizado el archivo maestro [`src/database/funciones_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/funciones_remesas.sql).
- **Frontend:**
  - Modificado [`src/views/admin/AgentesBancariosAdmin.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/admin/AgentesBancariosAdmin.jsx):
    - Columna `Banco` con celda personalizada, `minWidth: '130px'`, `LogoEntidad` con `size={28}`, `shape="circle"`, prop `src` con fallback y tipografía `fw-semibold`.

### 4.4. Tareas Pendientes
- Ejecutar el script SQL [`src/database/actualizar_fn_agentes_bancarios_logo.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/actualizar_fn_agentes_bancarios_logo.sql) en el SQL Editor de Supabase.

---

## 5. Estandarización de Selectores en el Modal con SelectGenerico

### 5.1. Propósito y Alcance
Modernizar la experiencia de usuario en el modal de creación y edición de agentes bancarios ([`AgentesBancariosAdmin.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/admin/AgentesBancariosAdmin.jsx)), sustituyendo los elementos `<CFormSelect>` nativos por el componente [`SelectGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/SelectGenerico.jsx) para obtener búsqueda reactiva (`isSearchable`), soporte nativo de tema oscuro/claro y posicionamiento desacoplado con portal fijo (`menuPortalTarget={document.body}`).

### 5.2. Reglas de Negocio y Comportamiento UI
- **RN-AG-SEL-01 (Selector de Banco Obligatorio):**
  - Mapeo de opciones con `id_banco`, nombre comercial y abreviatura.
  - Renderizado visual personalizado vía `formatOptionLabel` que incorpora [`LogoEntidad`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/LogoEntidad.jsx) (`size={20}`, `shape="circle"`) junto al texto.
  - Validación reactiva: si el campo queda vacío al enviar o deseleccionar, aplica borde con variable de error CoreUI (`var(--cui-form-invalid-border-color)`) y despliega `<CFormFeedback invalid className="d-block">`.
- **RN-AG-SEL-02 (Selector de Sucursal Opcional):**
  - Permite asignar una sucursal física o desvincularla (`isClearable={true}`).
  - Cuando se limpia, almacena `''` que se transforma a `null` en el payload numérico (`id_sucursal: formData.id_sucursal ? Number(formData.id_sucursal) : null`).

### 5.3. Cambios Implementados
- **Frontend (`src/views/admin/AgentesBancariosAdmin.jsx`):**
  - Incorporado import de [`SelectGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/SelectGenerico.jsx) y `CFormLabel`.
  - Reemplazados los bloques `<CFormSelect>` por instancias de `<SelectGenerico>`.
  - Agregadas las listas de opciones `bancoOptions` y `sucursalOptions` junto a los handlers dedicados `handleBancoChange` y `handleSucursalChange`.
  - Coerción explícita de `id_banco` y `id_sucursal` como números enteros en el envío del formulario.

### 5.4. Pruebas Realizadas
- Compilación de producción con `npm run build` ejecutada exitosamente (0 errores, bundle generado en 33.8s).

