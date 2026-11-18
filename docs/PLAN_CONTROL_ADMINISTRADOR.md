# Plan Maestro de Control y Administración del Sistema

**Fecha de Actualización:** 2026-11-05 10:12:00-05:00  
**Rol:** Analista Funcional  
**Estado:** Módulo 1 (Torre de Control - MOD-21) 100% OPERATIVO | Módulo 2 (Políticas y Parámetros - MOD-22) 100% OPERATIVO | Módulo 4 (Consola Maestra Remesas e Historial - MOD-05) 100% OPERATIVO | Módulo 3 (Consola Central de Auditoría y PINs - MOD-23 / MOD-19) 100% OPERATIVO  
**Objetivo:** Dotar al Administrador del Sistema de control, gobierno, supervisión y analítica en tiempo real sobre toda la red de sucursales, cajas, transacciones y parámetros del negocio.

---

# PARTE I: El Mapa Maestro de los 4 Módulos Administrativos

Para que un Administrador del Sistema tenga el control total de la empresa, la plataforma se estructura en **4 grandes módulos de administración**:

```mermaid
flowchart TD
    Admin["Administrador del Sistema / Operaciones"]
    
    subgraph M1["MÓDULO 1: Torre de Control y Supervisión Global de Cajas"]
        M1A["Monitoreo multi-sucursal en vivo de cajas abiertas"]
        M1B["Detección y Cierre Administrativo de Cajas Huérfanas"]
        M1C["Alertas de Techo Máximo de Efectivo en Gaveta"]
        M1D["Control de Traslados de Efectivo en Tránsito"]
    end

    subgraph M2["MÓDULO 2: Parámetros del Sistema, Tarifarios y Límites"]
        M2A["Matriz de Comisiones de Remesas (Tramos / % / Fija)"]
        M2B["Tipo de Cambio Oficial Diario (PEN / USD)"]
        M2C["Límites Operativos y Umbrales de Autorización por PIN"]
    end

    subgraph M3["MÓDULO 3: Consola Central de Auditoría y Trazabilidad"]
        M3A["Bitácora de Anulaciones y Contra-asientos"]
        M3B["Trazabilidad de Códigos PIN (Emitidos vs Consumidos)"]
        M3C["Historial de Sesiones Forzadas y Alertas"]
    end

    subgraph M4["MÓDULO 4: Consola de Flujo de Remesas, Liquidez e Historial"]
        M4A["Captación de Hoy por Sucursal Origen"]
        M4B["Pendientes de Entrega y Semáforo de Cobertura en Caja"]
        M4C["Matriz de Rutas y Compensación Inter-Sedes"]
        M4D["Buscador Histórico Avanzado, Vencimientos y Reactivación (MOD-05)"]
    end

    Admin --> M1
    Admin --> M2
    Admin --> M3
    Admin --> M4
```

### Resumen de los 4 Módulos del Sistema:

1. **MÓDULO 1: Torre de Control y Supervisión Global de Cajas y Bóveda**
   - **Propósito:** Supervisar en tiempo real todas las ventanillas de todas las sucursales: quién abrió, saldos en efectivo en gaveta, cajas huérfanas de días previos sin cerrar y traslados de fondos en tránsito entre sedes.
2. **MÓDULO 2: Configuración de Parámetros Globales, Tarifarios y Límites**
   - **Propósito:** Parametrizar las comisiones de remesas (porcentuales, tramos fijos), fijar el Tipo de Cambio oficial diario (PEN/USD) y regular los límites de dinero permitidos en ventanilla antes de exigir PIN de autorización.
3. **MÓDULO 3: Consola Central de Auditoría y Seguridad Transaccional**
   - **Propósito:** Bitácora única para auditar anulaciones (remesas, movimientos de caja, operaciones de agente), notas de crédito, discrepancias en arqueos y trazabilidad completa de códigos PIN de autorización (MOD-19).
4. **MÓDULO 4: Consola de Flujo de Remesas, Liquidez e Historial Maestro (MOD-05)**
   - **Propósito:** Monitorear el flujo bidireccional de giros (captados en origen vs compromisos de desembolso en destino), contrastar compromisos contra el saldo en efectivo disponible en cada caja (semáforo de cobertura), y proveer el buscador histórico avanzado con soporte de vencimientos a 30 días, reactivación por Administrador y exportación a Excel.

---

# PARTE II: Plan de Ejecución Inmediato — MÓDULO 4 (Remesas, Liquidez e Historial)

*Se ejecuta en primer orden para resolver de inmediato el listado de captación de hoy, el control de compromisos de entrega y activar la vista pendiente de `/remesas/historial` (MOD-05).*

### 📌 Reglas de Negocio Incorporadas y Acordadas:
- **RN-REM-06 (Cobro Multisede):** El cliente puede cobrar en cualquier sucursal de la red. La sede destino al registrar es la sede prevista de cobro; al liquidar, se registra `id_sucursal_entrega = sucursal_efectiva`.
- **RN-REM-07 (Caducidad a 30 Días y Reactivación por Admin):** Remesas con más de 30 días calendario sin cobrar pasan a `VENCIDA` y se bloquean en ventanilla. Únicamente el Administrador puede reactivarlas con motivo auditado.
- **RN-REM-08 (Desembolso 100% en Soles):** Todo cobro en ventanilla se paga siempre en Soles (PEN) al tipo de cambio pactado. El semáforo de liquidez contrasta contra el saldo en efectivo en Soles.
- **RN-REM-09 (Búsqueda Multicriterio y Exportación):** Filtros dinámicos por código, fechas, remitente, beneficiario, billetera, estado, sedes y montos, con exportación a Excel / CSV con cabecera BOM UTF-8.

---

## Fases Técnicas de Ejecución del Módulo 4:

### 📋 Fase 1: Especificación y Documentación
- Registrar `RN-REM-06` a `RN-REM-09` en [`docs/REGLAS_NEGOCIO.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/REGLAS_NEGOCIO.md).
- Crear [`docs/modulos/remesas_historial.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/modulos/remesas_historial.md) con la especificación completa de la consola y la resolución de MOD-05.
- Actualizar [`docs/MODULOS.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/MODULOS.md) y [`docs/PENDIENTES.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/PENDIENTES.md).

### 🗄️ Fase 2: Base de Datos y Procedimientos SQL (`crud_remesas.sql`)
1. `ALTER TYPE estado_remesa ADD VALUE IF NOT EXISTS 'VENCIDA';`
2. `sp_marcar_remesas_vencidas_30dias(p_id_empresa)` (marcado automático).
3. `sp_reactivar_remesa_vencida(p_token, p_id_remesa, p_motivo)` (reactivación exclusiva del Administrador).
4. `sp_obtener_remesas_hoy_por_sucursal(p_token)` (Pestaña 1: captación de hoy por sede origen).
5. `sp_obtener_remesas_pendientes_cobertura(p_token)` (Pestaña 2: compromisos por sede destino vs saldo en efectivo de caja abierta para semáforo de liquidez).
6. `sp_obtener_matriz_rutas_remesas(p_token, p_fecha_inicio, p_fecha_fin)` (Pestaña 3: matriz origen vs destino).
7. `sp_buscar_remesas_avanzado(p_token, p_filtros JSONB)` (Pestaña 4: consulta paginada multicriterio).

### 🔌 Fase 3: Capa de Servicios Frontend (`remesasService.js`)
- Integrar métodos RPC: `obtenerRemesasHoyPorSucursal`, `obtenerRemesasPendientesCobertura`, `obtenerMatrizRutasRemesas`, `buscarRemesasAvanzado`, `reactivarRemesaVencida`.
- Función de exportación a archivo plano CSV/Excel BOM UTF-8.

### 💻 Fase 4: Desarrollo Frontend CoreUI (`/remesas/historial`)
- Contenedor con 4 pestañas interactivas CoreUI (`CNav`, `CNavItem`, `CNavLink`):
  - **Pestaña 1:** `TabRemesasHoySucursales.jsx` (Cards por sucursal + `DataTableGenerico` resumido).
  - **Pestaña 2:** `TabRemesasPendientesCobertura.jsx` (Semáforo de liquidez 🟢/🟡/🔴, badges de aging y saldos en Soles).
  - **Pestaña 3:** `TabMatrizRutasRemesas.jsx` (Matriz cruzada Origen ➔ Destino).
  - **Pestaña 4:** `TabBusquedaHistorialRemesas.jsx` (Filtros colapsables, `DataTableGenerico` con `FilaExpandibleGenerica` para fracciones/vouchers, exportación Excel y modal de reactivación de remesa vencida).

### 🧪 Fase 5: Pruebas, Verificación y Cierre Documental
- Compilación `npm run build` con 0 errores (verificado 2026-11-05 10:10:15).
- Verificación funcional de filtros, semáforos, exportación y reactivación.
- Actualización de [`docs/ESTADO_PROYECTO.md`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/docs/ESTADO_PROYECTO.md) y [`docs/MODULOS.md`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/docs/MODULOS.md).

---

# PARTE III: Estado de Ejecución de los 4 Módulos Administrativos

```
┌────────────────────────────────────────────────────────────────────────┐
│  MÓDULO 1: Torre de Control y Supervisión Global de Cajas (MOD-21)     │
│  Estado: 100% OPERATIVO                                                │
└────────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│  MÓDULO 2: Políticas y Parámetros Globales (MOD-22)                    │
│  Estado: 100% OPERATIVO (Pizarra T/C, Comisiones, Umbrales PIN)        │
└────────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│  MÓDULO 4: Consola Maestra de Remesas, Liquidez e Historial (MOD-05)   │
│  Estado: 100% OPERATIVO (Captación, Compromisos/Efectivo, Matriz, Busq)│
└────────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│  MÓDULO 3: Consola Central de Auditoría, Anulaciones y PINs (MOD-23)   │
│  Estado: 100% OPERATIVO (Bitácora Anulaciones, Monitor PINs, Sesiones) │
└────────────────────────────────────────────────────────────────────────┘
```
