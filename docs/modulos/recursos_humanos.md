# Módulo: Control de Personal y Recursos Humanos

**Última actualización:** 2026-10-30 22:42:00-05:00  
**Estado:** **Operativo (100% Completado — Fases 1 a 5 y Estandarización de UX)**  
**Código de Módulo:** `MOD-17`  
**Rutas Frontend:**
- `/rh/marcaciones`: Panel de Marcaciones Personales del Colaborador (Operativo)
- `/rh/asistencia`: Consola de Supervisión y Monitoreo de Asistencia (Operativo)
- `/rh/permisos`: Gestión de Permisos, Vacaciones y Licencias (Operativo)
- `/rh/pagos`: Control de Pagos, Adelantos y Liquidación Mensual (Operativo)
- `/rh/directorio`: Directorio de Equipo y Alertas de Cumpleaños (Operativo)
**Vistas y Componentes:**
- [`AttendanceQuickButton.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/header/AttendanceQuickButton.jsx): Botón rápido en cabecera con estado en tiempo real
- [`BirthdayAlertDropdown.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/header/BirthdayAlertDropdown.jsx): Dropdown con notificaciones de cumpleaños en Header
- [`CumpleanosMesCard.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/dashboard/CumpleanosMesCard.jsx): Tarjeta informativa de cumpleaños en Dashboard
- [`MisMarcaciones.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/rh/MisMarcaciones.jsx): Panel personal de jornada
- [`GestionAsistencia.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/rh/GestionAsistencia.jsx): Consola de supervisión y marcación manual
- [`GestionPermisos.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/rh/GestionPermisos.jsx): Gestión de permisos, evaluación supervisada y feriados
- [`GestionPagos.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/rh/GestionPagos.jsx): Consola de nómina, adelantos y liquidación de sueldo
- [`DirectorioPersonal.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/rh/DirectorioPersonal.jsx): Directorio corporativo, fichas de contacto y festejados
**Servicios Principales:** [`asistenciaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/asistenciaService.js), [`pagosService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/pagosService.js), [`directorioService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/directorioService.js)  
**Archivo SQL Modular:** [`src/database/crud_recursos_humanos.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/crud_recursos_humanos.sql)

---

## 1. Propósito y Alcance

Proveer una solución integral para la gestión del talento humano de la empresa, abarcando el ciclo completo de asistencia en ventanilla y sucursales (check-in, refrigerio, checkout), el monitoreo en vivo de colaboradores por sede, el trámite y aprobación de permisos y vacaciones con impacto salarial, el control administrativo de adelantos y liquidaciones de sueldo vinculadas a cuentas corporativas de planilla, y el directorio corporativo con alertas de cumpleaños.

---

## 2. Reglas de Negocio Confirmadas (`RN-RH-01` a `RN-RH-12`)

- **RN-RH-01 (Origen por Token):** Marcación autenticada por token de sesión activa sin manipulación de IDs en frontend.
- **RN-RH-02 (Doble Acceso UI):** Acceso rápido de 1-clic en cabecera (`AppHeader.jsx`) y panel detallado en `/rh/marcaciones`.
- **RN-RH-03 (Jornada Continua):** Secuencia `ENTRADA` $\rightarrow$ *(Opcional `INICIO_REFRIGERIO` $\rightarrow$ `FIN_REFRIGERIO`)* $\rightarrow$ `SALIDA`.
- **RN-RH-04 (Refrigerio Opcional):** Posibilidad de marcar `SALIDA` directa tras `ENTRADA` si no se hace uso de refrigerio.
- **RN-RH-05 (Autonomía Calendario):** Cada día inicia en estado limpio `SIN_ENTRADA`. Jornadas previas incompletas quedan auditadas sin bloquear el día actual.
- **RN-RH-06 (Alerta Visible con Caja):** Advertencia visible (toast/alerta) en Caja ante operaciones sin entrada o al marcar salida con caja abierta.
- **RN-RH-07 (Supervisión y Ajustes Manuales):** Monitoreo en vivo en `/rh/asistencia` y registro de marcas manuales por contingencia con motivo auditado.
- **RN-RH-08 (Permisos y Vacaciones):** Solicitudes en `/rh/permisos` con aprobación por `ADMIN` o `SUPERVISOR`.
- **RN-RH-09 (Cómputo Salarial de Ausencias):** Permisos sin goce de haber descuentan de forma proporcional: $\frac{\text{Salario}}{30} \times \text{Días Sin Goce}$. Feriados protegidos.
- **RN-RH-10 (Fondos de Pagos y Adelantos):** Prohibido el uso de gaveta de ventanilla. Financiado administrativamente desde una Cuenta Empresa específica de Planilla/RH.
- **RN-RH-11 (Liquidación Automática):** Sin tope de adelantos; deducción automática en fin de mes: $\text{Neto} = \text{Salario} - \sum \text{Adelantos} - \text{Deducción Ausencias}$.
- **RN-RH-12 (Directorio y Cumpleaños):** Alertas en Header (hoy y 7 días), tarjeta en Dashboard y directorio corporativo.

---

## 3. Plan de Trabajo Modular por Fases

1. **Fase 1: Control de Asistencia y Marcación Operativa (Cajero + Header) — Completado (2026-10-30 17:23:00-05:00):**
   - Adecuación de ENUM `metodo_marcacion` (`WEB`, `MANUAL`) y columnas de auditoría en `marcaciones`.
   - Procedimiento `sp_marcar_asistencia_app` con máquina de estados estricta y refrigerio opcional (`RN-RH-01` a `RN-RH-04`).
   - Función `fn_obtener_estado_asistencia_hoy` para consulta atómica y en tiempo real del estado de jornada.
   - Función `fn_verificar_asistencia_caja` para emisión de alertas visibles preventivas en caja sin bloqueo (`RN-RH-06`).
   - Función `sp_listar_mis_marcaciones_mes` con cómputo neto de horas trabajadas y minutos de refrigerio.
   - Componente [`AttendanceQuickButton.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/header/AttendanceQuickButton.jsx) integrado en [`AppHeader.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/AppHeader.jsx) con evento reactivo global `attendance-updated` y modal preventivo de caja abierta.
   - Vista [`MisMarcaciones.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/rh/MisMarcaciones.jsx) en `/rh/marcaciones` con reloj en vivo, desglose de marcas del día y tabla mensual.
   - Alerta visible preventiva en [`AperturaCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx) y [`GestionCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx).

2. **Fase 2: Consola de Supervisión de Asistencia en Tiempo Real — Completado (2026-10-30 17:34:00-05:00):**
   - Procedimiento `sp_listar_asistencia_sucursal_dia` con filtros por sucursal (`ADMIN`/`SUPERVISOR` global o sede específica) y fecha histórica/hoy (`RN-RH-07`).
   - Procedimiento `sp_registrar_marcacion_manual` para contingencias justificadas con motivo obligatorio (mínimo 5 caracteres), fecha no futura y auditoría inmutable del supervisor (`created_by`).
   - Consola integral [`GestionAsistencia.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/rh/GestionAsistencia.jsx) en `/rh/asistencia` con restricción por rol, 4 tarjetas KPI en vivo (Total, Trabajando, Refrigerio, Sin Entrada), selector de sucursales con `branchService`, selector de fecha, buscador en tiempo real, tabla con avatars y horas efectivas, y modal para registro manual de contingencias.

3. **Fase 3: Permisos, Vacaciones y Calendario de Feriados — Completado (2026-10-30 17:51:00-05:00):**
   - Adecuación de tabla `permisos` con columnas `con_goce_haber`, `dias`, `fecha_resolucion` y `observacion_resolucion` (`RN-RH-08`, `RN-RH-09`).
   - Procedimiento `sp_solicitar_permiso` con cálculo de días y prevención de solapamientos con solicitudes activas.
   - Procedimiento `sp_listar_mis_permisos` para la bandeja personal del colaborador.
   - Procedimiento `sp_listar_permisos_empresa` con filtros de supervisión por estado (`PENDIENTE`, `APROBADO`, `RECHAZADO`), sucursal y año.
   - Procedimiento `sp_evaluar_permiso` con validación estricta de rol (`ADMIN`/`SUPERVISOR`), distinción de goce de haber y nota de resolución.
   - Procedimientos `sp_listar_dias_no_laborados` y `sp_guardar_dia_no_laborado` para el calendario de feriados oficiales y corporativos.
   - Consola integral [`GestionPermisos.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/rh/GestionPermisos.jsx) en `/rh/permisos` con 3 pestañas: *Mis Solicitudes y Vacaciones*, *Bandeja de Aprobaciones (Supervisión)* con badge de pendientes, y *Calendario de Feriados*.

4. **Fase 4: Control de Pagos, Adelantos y Liquidación Mensual — Completado (2026-10-30 19:52:00-05:00):**
   - Adecuación de tabla `pagos` con columnas `id_empresa`, `id_cuenta_empresa`, `id_transaccion_cuenta`, `nro_operacion`, `salario_base`, `descuento_adelantos`, `descuento_ausencias`, `dias_sin_goce`, `anulado_por`, `motivo_anulacion`, `fecha_anulacion`.
   - Procedimiento `sp_calcular_prepayroll_mes` para cómputo atómico de nómina, adelantos del mes y deducción proporcional por ausencias sin goce (`RN-RH-09`, `RN-RH-11`, `RN-FIN-01`).
   - Procedimiento `sp_registrar_pago_adelanto` con inserción automática del egreso en `transacciones_cuenta_empresa` y deducción inmediata en el saldo de la cuenta corporativa pagadora (`RN-RH-10`).
   - Procedimiento `sp_registrar_liquidacion_mensual` con validación de período, cómputo neto automático, débito bancario y emisión del honorario mensual.
   - Procedimiento `sp_listar_pagos_empresa` con filtros por período, colaborador, tipo y estado para historial/auditoría.
   - Procedimiento `sp_anular_pago` con reversión de saldo en la cuenta corporativa y anulación inmutable (`RN-AUD-01`).
   - Procedimiento `sp_obtener_recibo_pago` para visualización e impresión de boleta de haberes.
   - Capa de servicios en [`pagosService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/pagosService.js).
   - Consola integral [`GestionPagos.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/rh/GestionPagos.jsx) en `/rh/pagos` estructurada en 3 pestañas: *Nómina y Liquidación Mensual*, *Adelantos de Sueldo* e *Historial Consolidado de Pagos y Auditoría*, más modales de liquidación, registro de adelanto, anulación y recibo imprimible.

5. **Fase 5: Directorio del Personal y Alertas de Cumpleaños — Completado (2026-10-30 20:11:00-05:00):**
   - Procedimiento `sp_listar_directorio_personal` con cálculo automático de días faltantes para cumpleaños (`dias_faltantes_cumple`), edad actual, sucursal activa y canales de contacto directo (`RN-RH-12`).
   - Función liviana `fn_obtener_cumpleanos_alertas` para consulta en tiempo real de festejados de hoy, de los próximos 7 días y del mes actual.
   - Capa de servicios en [`directorioService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/directorioService.js).
   - Componente [`BirthdayAlertDropdown.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/header/BirthdayAlertDropdown.jsx) en cabecera ([`AppHeader.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/AppHeader.jsx)) con badge dinámico de festejados e información contextual.
   - Widget [`CumpleanosMesCard.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/dashboard/CumpleanosMesCard.jsx) integrado en [`Dashboard.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/dashboard/Dashboard.jsx) con acceso directo.
   - Consola integral [`DirectorioPersonal.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/rh/DirectorioPersonal.jsx) en `/rh/directorio` con vista conmutable en Cards o Tabla, badges festivos, enlaces de llamada rápida (`tel:`), chat de WhatsApp (`wa.me`) y modal de ficha de colaborador.
   - Enrutamiento activo en [`routes.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/routes.js).

---

## 4. Registro de Ajustes y Casuísticas (2026-10-30 21:20:00-05:00)

- **Compatibilidad PostgREST en Marcaciones:** Se definió `p_tipo VARCHAR` en `sp_marcar_asistencia_app` con validación y casteo interno a `tipo_marcacion`, resolviendo la detección de firma en el schema cache de Supabase.
- **Cancelación de modificación de clave foránea:** A solicitud explícita, se canceló y revirtió la relajación de `id_sucursal` (`DROP NOT NULL`) y la resolución automática de sucursales en `marcaciones`. Se mantiene la integridad estricta referencial con `sucursales(id_sucursal)`.
- **Exclusión Estricta de Marcaciones para Administradores:** Los usuarios con rol `ADMIN` no registran asistencia operativa diaria. `AttendanceQuickButton` se oculta para dicho rol, `MisMarcaciones.jsx` muestra tarjeta de exención informativa y en base de datos (`sp_marcar_asistencia_app`, `fn_verificar_asistencia_caja`) se valida que los administradores no estén sujetos a control de jornada en ventanilla ni reciban falsas alertas de caja abierta sin entrada.
- **Selección Asistida de Sucursal para Colaboradores:** Si un colaborador operativo intenta marcar asistencia sin tener sucursal seleccionada en su sesión activa (`id_sucursal IS NULL` o `0`), el sistema despliega el modal interactivo de selección de sucursal (`ModalSeleccionSucursal`), actualiza la sesión en backend y frontend, y completa inmediatamente la marcación solicitada.
- **Estandarización de UX — Eliminación Total de Diálogos Nativos del Navegador (2026-10-30 22:42:00-05:00):**
  - Se erradicaron todas las llamadas a diálogos nativos del navegador (`window.confirm`, `confirm`, `alert`, `prompt`) en todo el módulo de Recursos Humanos y el componente de cabecera:
    - [`AttendanceQuickButton.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/header/AttendanceQuickButton.jsx): Marcaciones de Entrada, Salida, Inicio de Refrigerio y Fin de Refrigerio ahora solicitan confirmación mediante un modal interactivo CoreUI `<CModal>` alineado al centro, con cabecera temática coloreada según la acción y spinner de carga en el botón de confirmación.
    - [`MisMarcaciones.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/rh/MisMarcaciones.jsx): Botones de Entrada, Refrigerio y Salida reemplazados por modal interactivo `<CModal>`.
  - Reemplazo de bloques de advertencia HTML planos (`<div className="alert alert-...">`) por componentes CoreUI `<CAlert>` en [`MisMarcaciones.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/rh/MisMarcaciones.jsx), [`AttendanceQuickButton.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/header/AttendanceQuickButton.jsx), [`GestionAsistencia.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/rh/GestionAsistencia.jsx) y [`GestionPermisos.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/rh/GestionPermisos.jsx).
  - Verificación global por grep certificó 0 diálogos nativos en todo el código fuente de `src/`.
- **Modernización Modo Oscuro en Modales de Permisos (2026-10-31 00:03:00-05:00):**
  - En el modal *Nueva Solicitud de Permiso / Vacaciones* de [`GestionPermisos.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/rh/GestionPermisos.jsx), se reemplazó el contenedor plano `CAlert color="secondary"` por [`CardGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/CardGenerico.jsx) (`bg-body-secondary border d-flex flex-row justify-content-between align-items-center`) para el cálculo reactivo de días calendario solicitados, eliminando el fondo blanco/grisáceo discordante en modo oscuro.
  - En el modal de *Evaluación de Solicitudes*, se estandarizaron la tarjeta de resumen del colaborador y el bloque condicional de goce de haber con `CardGenerico` y `bg-body-secondary`.
- **Estandarización de Tablas con DataTableGenerico (2026-10-31 00:16:00-05:00):**
  - Se sustituyeron las 3 tablas manuales `CTable` con `<CTableHead className="table-light">` en [`GestionPermisos.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/rh/GestionPermisos.jsx) por [`DataTableGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/DataTableGenerico.jsx):
    1. *Pestaña 1 (Mis Solicitudes y Vacaciones):* Buscador en tiempo real, exportador CSV (`mis_permisos_[año]`), paginación y renderizado seguro de aprobaciones.
    2. *Pestaña 2 (Bandeja de Supervisión):* Filtro reactivo por colaborador, sucursal o motivo, exportación a CSV y botones de evaluación interactiva.
    3. *Pestaña 3 (Calendario de Feriados):* Fechas en formato completo amigable en español con badges de alcance.
  - Se eliminó el blanqueado de cabeceras en modo oscuro garantizando coherencia visual uniforme con el resto del panel.





