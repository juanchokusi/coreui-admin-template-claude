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

---

## 6. Aislamiento Multi-Tenant Estricto en Listado de Agentes (2026-10-31 07:58:00-05:00)

### 6.1. Propósito y Alcance
Garantizar el aislamiento multi-tenant a nivel de base de datos en la consulta maestra de agentes bancarios (`sp_listar_agentes_bancarios`), impidiendo que un operador o administrador de una empresa visualice terminales, cuentas o agentes pertenecientes a otra entidad corporativa.

### 6.2. Reglas de Negocio
- **RN-AG-TENANT-01 (Aislamiento por Token de Sesión):** El procedimiento valida el token activo mediante `fn_validar_token(p_token)` y extrae la variable de empresa `v_empresa`.
- **RN-AG-TENANT-02 (Filtro WHERE Obligatorio):** La consulta filtra estrictamente con `WHERE a.id_empresa = v_empresa` y restringe las sucursales asociadas a la empresa actual (`AND s.id_empresa = v_empresa`).
- **RN-AG-TENANT-03 (Preservación de Atributos Visuales):** Se mantiene el soporte de logotipos bancarios con `b.logo_url AS banco_logo_url`.

### 6.3. Cambios Implementados
- **Archivo SQL:** Actualizado [`src/database/crud_agentes_bancarios.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_agentes_bancarios.sql) incorporando `v_empresa` y la cláusula `WHERE a.id_empresa = v_empresa`.

### 6.4. Pruebas Realizadas
- Verificación de consistencia de sintaxis SQL y compilación frontend con `npm run build` (0 errores).

---

## 7. Corrección de Consulta de Movimientos de Agente (2026-10-31 08:16:00-05:00)

### 7.1. Propósito y Alcance
Resolver el error de base de datos PostgreSQL `42703 (column ta.monto_cuenta_ing does not exist)` producido al seleccionar un agente bancario en el visor de movimientos / `COffcanvas` de [`OperacionesAgentes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/OperacionesAgentes.jsx) mediante la llamada a `sp_listar_movimientos_agente`.

### 7.2. Diagnóstico Técnico y Reglas Acordadas
- **RN-AG-MOV-01 (Desacoplamiento de Columnas Desnormalizadas):** La tabla física `transacciones_agente` utiliza columnas normalizadas `monto_ing`, `monto_sal`, `impacto_saldo` y `naturaleza`. Las columnas `monto_cuenta_ing`, `monto_cuenta_sal`, `monto_efectivo_ing` y `monto_efectivo_sal` no existen como campos físicos en la tabla.
- **RN-AG-MOV-02 (Cálculo Dinámico según Tipo e Impacto):**
  - Para `DEPOSITO`, `PAGO` o `RECARGA`: se computa salida de cuenta POS (`monto_cuenta_sal`) e ingreso de efectivo físico a gaveta (`monto_efectivo_ing`).
  - Para `RETIRO`: se computa ingreso a cuenta POS (`monto_cuenta_ing`) y entrega de efectivo al cliente (`monto_efectivo_sal`).
  - Para movimientos directos (ej. traslados de caja o débitos de cuenta): se proyecta el monto hacia Cuenta o Efectivo según `impacto_saldo`.
- **RN-AG-MOV-03 (Aislamiento Multi-Tenant):** Se añade el filtro mandatorio `ta.id_empresa = v_empresa` obtenido del token de sesión (`fn_validar_token`).

### 7.3. Cambios Implementados
- **Archivo SQL:** Actualizado [`src/database/crud_agentes_bancarios.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_agentes_bancarios.sql) redefiniendo `sp_listar_movimientos_agente` con bloques `CASE WHEN` para las 4 métricas monetarias y filtro `ta.id_empresa = v_empresa`.

### 7.4. Pruebas Realizadas
- Compilación de producción con `npm run build` ejecutada exitosamente (0 errores, 4.67s).

---

## 8. Estandarización de Modo Oscuro en Modales de Turno con Componentes Propios (2026-10-31 08:30:00-05:00)

### 8.1. Propósito y Alcance
Subsanar los problemas de contraste y fondos blancos fijos en el modal de apertura de turno de agente bancario ([`ModalAperturarTurnoAgente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/componentes/ModalAperturarTurnoAgente.jsx)) y en el modal de cierre de turno ([`ModalCerrarTurnoAgente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/componentes/ModalCerrarTurnoAgente.jsx)) durante el uso del tema oscuro.

### 8.2. Reglas de Negocio y Presentación Visual
- **RN-AG-UI-01 (Uso de Componentes Propios):** Reemplazar contenedores nativos `div.bg-light` por el componente corporativo [`CardGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/CardGenerico.jsx), el cual detecta dinámicamente el tema de CoreUI y aplica fondos elevados adaptables en dark mode.
- **RN-AG-UI-02 (Identidad Bancaria Vectorial):** Integrar [`LogoEntidad`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/LogoEntidad.jsx) para desplegar el logo del banco en formato circular con fallback y soporte de tema.
- **RN-AG-UI-03 (Prefijos de Moneda Adaptables):** Migración de `span.input-group-text.bg-light` / `bg-white` a `<CInputGroupText className="fw-bold bg-body-tertiary text-body border-secondary-subtle">` con símbolo dinámico (`S/.` / `$`).

### 8.3. Cambios Implementados
- **Frontend:**
  - Modificado [`src/views/agentes/componentes/ModalAperturarTurnoAgente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/componentes/ModalAperturarTurnoAgente.jsx): incorporación de `CardGenerico`, `LogoEntidad`, `CInputGroup`, `CInputGroupText` y `CBadge`.
  - Modificado [`src/views/agentes/componentes/ModalCerrarTurnoAgente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/componentes/ModalCerrarTurnoAgente.jsx): estandarización paralela de tarjetas de arqueo y banner de agente con `CardGenerico` y `LogoEntidad`.

### 8.4. Pruebas Realizadas
- Compilación de producción con `npm run build` ejecutada exitosamente (0 errores, 13.81s).

---

## 9. Formato Monetario ATM en Vivo para Saldos Iniciales de Turno (2026-10-31 08:48:00-05:00)

### 9.1. Propósito y Alcance
Proveer una experiencia de digitación ergonómica y precisa en los campos de *Saldo Inicial de Cuenta POS* y *Saldo Inicial de Efectivo en Cajón* del modal de apertura ([`ModalAperturarTurnoAgente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/componentes/ModalAperturarTurnoAgente.jsx)), formateando en tiempo real con separadores de miles y decimales exactos (`S/. 1,230.00`, `S/. 45,780.25`) utilizando las utilidades de validación corporativas ([`src/utils/validaciones.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/utils/validaciones.js)).

### 9.2. Reglas de Negocio y Formateo
- **RN-AG-ATM-01 (Formato ATM con Separador de Miles):** La digitación opera bajo la máscara ATM donde cada tecla numérica inserta centavos desplazando el valor a la izquierda, formateando con `en-US` (`minimumFractionDigits: 2`, `maximumFractionDigits: 2`) e incorporando el prefijo de divisa según el agente (`S/. ` para PEN o `$ ` para USD).
- **RN-AG-ATM-02 (Centralización en Utilidades):** Se extiende la función `formatATM(val, prefix = 'S/. ')` en `src/utils/validaciones.js` para aceptar opcionalmente el prefijo de la moneda del turno.
- **RN-AG-ATM-03 (Desacoplamiento de Envío):** El estado local preserva el valor numérico en formato decimal estándar (`"1230.00"`) para enviar `parseFloat` a `sp_aperturar_turno_agente`, garantizando que la base de datos reciba valores numéricos limpios sin símbolos ni separadores.

### 9.3. Cambios Implementados
- **Utilidades (`src/utils/validaciones.js`):**
  - Actualización de `formatATM(val, prefix = 'S/. ')` para incluir dinámicamente el prefijo monetario solicitado.
- **Frontend (`ModalAperturarTurnoAgente.jsx` y `ModalCerrarTurnoAgente.jsx`):**
  - Inputs con `inputMode="numeric"`, `type="text"`, alineación a la derecha `text-end font-monospace fs-5 fw-bold`.
  - Handlers dedicados `handleCuentaChange` y `handleEfectivoChange` con extracción de dígitos (`replace(/\D/g, '')`) y cálculo centesimal.
  - Renderizado reactivo con `formatATM(valor, prefixMoneda)`.

### 9.4. Pruebas Realizadas
- Compilación de producción con `npm run build` ejecutada exitosamente (0 errores, 3.37s).

---

## 10. Modernización del Offcanvas de Operaciones con DataTableGenerico y Formato en Soles (2026-10-31 09:07:00-05:00)

### 10.1. Propósito y Alcance
Sustituir la tabla artesanal `<CTable>` en el panel lateral Offcanvas (`PanelOperacionesAgente.jsx` / [`TablaSeleccionAgente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/componentes/TablaSeleccionAgente.jsx)) por el componente estandarizado [`DataTableGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/DataTableGenerico.jsx) configurado **sin paginación**, unificando la búsqueda y el formateo de montos en Soles mediante las funciones centralizadas de [`src/utils/validaciones.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/utils/validaciones.js).

### 10.2. Reglas de Negocio y Presentación Visual
- **RN-AG-OFF-01 (Tabla Sin Paginación en Offcanvas):** Dado que el panel lateral está acotado al flujo de selección rápida de agentes de la sucursal, se deshabilita la paginación (`pagination={false}`) permitiendo la visualización directa de la lista con cabecera fija (`fixedHeader`, `fixedHeaderScrollHeight="250px"`) y modo compacto (`dense`).
- **RN-AG-OFF-02 (Búsqueda Reactiva Integrada):** Se aprovecha el prop `buscador={true}` nativo de `DataTableGenerico`, eliminando inputs redundantes de búsqueda manual y filtrando reactivamente por nombre de agente, abreviatura/nombre de banco y número de cuenta.
- **RN-AG-OFF-03 (Resaltado Adaptativo de Selección):** Se implementa `conditionalRowStyles` sobre la fila del agente activo utilizando variables CSS adaptables (`--cui-primary-bg-subtle`, `--cui-primary`), asegurando contraste y legibilidad tanto en tema claro como oscuro.
- **RN-AG-OFF-04 (Formato Monetario en Soles Centralizado):** Todos los montos de la tabla (`Saldo Cuenta`, `Saldo Efectivo`), del selector de cabecera y del formulario de registro utilizan `formatMoneySoles` (o `formatMoneyDivisa` si la cuenta es en USD) de `src/utils/validaciones.js`, garantizando la representación monetaria consistente `S/. 1,230.00` y erradicando formateadores locales `toLocaleString`.
- **RN-AG-OFF-05 (Input de Monto con Máscara ATM en Formulario):** El campo *Monto en Soles / Dólares* en [`FormularioMovimientoAgente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/componentes/FormularioMovimientoAgente.jsx) implementa la máscara en vivo `formatATM(monto, prefixMoneda)` de `src/utils/validaciones.js`. Cada dígito ingresado desplaza los centavos con separador de miles en tiempo real (`S/. 1,250.35`), desacoplando el valor decimal numérico para el registro transaccional exacto.

### 10.3. Cambios Implementados
- **Componente Común (`src/components/common/DataTableGenerico.jsx`):**
  - Declaración explícita del prop `pagination = true` y paso condicional `pagination={pagination}` a `<DataTable />` para permitir su deshabilitación limpia con `pagination={false}`.
- **Frontend (`src/views/agentes/componentes/TablaSeleccionAgente.jsx`):**
  - Reemplazo completo de `<CTable>` y buscador manual por `<DataTableGenerico pagination={false} buscador={true} />`.
  - Columnas estructuradas con `LogoEntidad`, badges de turno, y montos en Soles con `formatMoneySoles`.
- **Formulario y Consola (`FormularioMovimientoAgente.jsx`, `OperacionesAgentes.jsx`, `TablaMovimientosAgente.jsx`):**
  - Sustitución de `formatMoneda` artesanal por `formatMoneySoles` y `formatMoneyDivisa` de `src/utils/validaciones.js`.
  - Input de *Monto* en `FormularioMovimientoAgente.jsx` adaptado con `formatATM(monto, prefixMoneda)`, handler centesimal `handleMontoChange`, alineación derecha y tipografía monoespaciada (`text-end font-monospace fs-5 fw-bold`).

### 10.4. Pruebas Realizadas
- Compilación de producción con `npm run build` ejecutada exitosamente (0 errores, 8.06s).




