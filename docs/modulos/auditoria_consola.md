# Módulo: Consola Central de Auditoría, Anulaciones y PINs de Autorización

**ID Módulo:** `MOD-23` (Consola Central de Auditoría) / Integrado con `MOD-19` (PINs de Autorización)  
**Fecha de Implementación:** 2026-11-05 10:11:00-05:00  
**Ruta Frontend:** `/admin/auditoria` (y alias `/administracion/auditoria`, `/admin/autorizaciones`)  
**Vistas y Componentes:**
- [`ConsolaAuditoriaAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/auditoria/ConsolaAuditoriaAdmin.jsx): Contenedor maestro con pestañas CoreUI (`CNav`, `CNavItem`, `CNavLink`) y control estricto de roles (`ADMIN`, `SUPERVISOR`).
- [`TabBitacoraAnulaciones.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/auditoria/TabBitacoraAnulaciones.jsx): Feed unificado de operaciones canceladas (Remesas, Caja, Agente, Comprobantes, Cuentas), KPIs en Soles/Dólares, filtros por módulo y exportación a Excel BOM UTF-8.
- [`TabTrazabilidadPins.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/auditoria/TabTrazabilidadPins.jsx): Monitor del ciclo de vida de claves PIN (`ACTIVO`, `CONSUMIDO`, `REVOCADO`, `EXPIRADO`), emisión interactiva y revocación con justificación obligatoria.
- [`TabSeguridadSesiones.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/auditoria/TabSeguridadSesiones.jsx): Bitácora inmutable de eventos críticos (cierres forzosos de cajas huérfanas, bloqueos por intentos fallidos, reingresos forzados de sesión).

**Servicio Frontend:** [`src/services/auditoriaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/auditoriaService.js)  
**Procedimientos SQL (`crud_auditoria.sql`):**
1. `sp_auditoria_anulaciones_consolidadas(p_token UUID, p_filtros JSONB)`
2. `sp_auditoria_listar_pins(p_token UUID, p_filtros JSONB)`
3. `sp_auditoria_sesiones_seguridad(p_token UUID, p_filtros JSONB)`

---

## 1. Propósito y Alcance

Centralizar en un panel de control forense de nivel administrativo toda la actividad de riesgo, rectificaciones contables y eventos de seguridad en la empresa:
- **Trazabilidad de Anulaciones (`RN-AUD-01`, `RN-AUD-02`):** Garantizar que ninguna transacción sea borrada físicamente (`NO DELETE`), auditando en una sola vista todas las anulaciones de Remesas, Movimientos de Caja física, Operaciones de Agente Bancario, Comprobantes/Notas de Crédito y Cuentas Corporativas.
- **Gobierno de Claves PIN (`RN-PIN-01` a `RN-PIN-05`):** Monitorear quién emitió cada PIN, para qué cajero, en qué ventanilla se consumió, qué operación desbloqueó y revocar preventivamente autorizaciones obsoletas.
- **Seguridad y Cierres Administrativos:** Registrar los cierres forzosos ejecutados desde la Torre de Control de Cajas (`MOD-21`), bloqueos temporales de cuentas y reingresos.

---

## 2. Reglas de Negocio Implementadas

### RN-AUD-01 y RN-AUD-02: Consolidación Inmutable de Anulaciones
- Todo registro anulado se conserva en base de datos con su timestamp de anulación (`updated_at`), motivo justificado y usuario responsable.
- La consulta consolida mediante `UNION ALL` transacciones de:
  - `remesas` (`estado = 'ANULADA'`)
  - `movimientos_caja` (`estado = 'ANULADO'`)
  - `transacciones_agente` (`estado = 'ANULADO'`)
  - `comprobantes` (`estado = 'ANULADO'`)
  - `transacciones_cuenta_empresa` (`estado = 'ANULADO'`)
- Los KPIs calculan en tiempo real el monto total revertido o cancelado en Soles (PEN) y Dólares (USD), además del desglose cuantitativo por módulo.

### RN-PIN-01 a RN-PIN-05: Ciclo de Vida y Trazabilidad del PIN
- Visualización de claves de 6 dígitos seguros (alfabeto base-31 sin ambigüedad).
- Enlace directo entre el PIN y la operación que desbloqueó (`referencia_operacion`).
- Expiración automática al cierre de turno o fin de día calendario.
- Revocación administrativa inmediata con registro de motivo.

### RN-LOG-07 y RN-LOG-08: Log de Seguridad y Sesiones
- Registro de los cierres forzosos de cajas huérfanas de días anteriores (`CIERRE_FORZOSO_ADMIN`).
- Registro de bloqueos temporales por más de 5 intentos fallidos de login (`BLOQUEO_INTENTOS`).
- Trazabilidad de IP y nombre de equipo de la estación de trabajo.

---

## 3. Especificación Técnica

### Procedimiento SQL 1: `sp_auditoria_anulaciones_consolidadas`
- **Filtros admitidos:** `fecha_inicio`, `fecha_fin`, `modulo` (TODOS, REMESAS, CAJA_FISICA, AGENTE_BANCARIO, COMPROBANTES, CUENTAS_BANCARIAS), `id_sucursal`, `busqueda` (código, responsable o motivo), `limit`, `offset`.
- **Retorno:** JSON estructurado con `total`, `kpis` consolidados y arreglo paginado de `anulaciones` con `detalles_extra` en JSONB.

### Procedimiento SQL 2: `sp_auditoria_listar_pins`
- **Filtros admitidos:** `fecha_inicio`, `fecha_fin`, `estado` (TODOS, ACTIVO, CONSUMIDO, REVOCADO, EXPIRADO), `accion`, `id_sucursal`, `busqueda`.
- **Retorno:** JSON con KPIs cuantitativos por estado y lista paginada de claves PIN con datos de consumo en ventanilla.

### Procedimiento SQL 3: `sp_auditoria_sesiones_seguridad`
- **Filtros admitidos:** `fecha_inicio`, `fecha_fin`, `evento` (TODOS, CIERRE_FORZOSO_ADMIN, BLOQUEO_INTENTOS, REINGRESO_CIERRE_PREVIO, LOGIN_EXITOSO, LOGIN_FALLIDO, LOGOUT), `id_empleado`, `busqueda`.
- **Retorno:** JSON con eventos inmutables de auditoría de sesiones enriquecidos con código, nombre y rol del empleado.

