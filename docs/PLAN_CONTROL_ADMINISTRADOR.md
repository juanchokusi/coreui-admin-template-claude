# Plan de Módulos de Control y Administración del Sistema

**Fecha de Creación:** 2026-11-02 19:55:00-05:00  
**Rol:** Analista Funcional  
**Estado:** Propuesta estructurada pendiente de aprobación de prioridad y reglas de negocio  
**Propósito:** Servir como guía y base de trabajo para continuar desde otra PC la definición e implementación de los módulos necesarios para que el Administrador del Sistema tenga gobierno, supervisión y control total.

---

## 1. Diagnóstico Funcional del Estado Actual

El sistema dispone de una infraestructura operativa robusta orientada a la **ventanilla** y catálogos base:
- **Operatividad de Ventanilla:** Recepción y entrega de remesas (MOD-03/04), operaciones y turnos de agentes bancarios (MOD-11), movimientos diarios de caja y arqueo ciego (MOD-06/07/08), y facturación electrónica (MOD-16).
- **Catálogos y Parámetros Base:** Empresas, sucursales, empleados, bancos, billeteras, tipos de transacción, conceptos de caja, tickets térmicos y comprobantes.

### 🔍 Brechas Funcionales de Control para el Administrador
Actualmente, las interfaces de caja y transacciones están diseñadas para el **cajero u operador individual** dentro de su sucursal asignada. Un **Administrador del Sistema** enfrenta las siguientes limitaciones:
1. **Falta de Torre de Control de Cajas en Tiempo Real:** El Administrador no puede supervisar simultáneamente todas las cajas de todas las sucursales: quién abrió, a qué hora, cuánto efectivo acumula en gaveta, si hay cajas huérfanas de días anteriores sin cerrar, o traslados de efectivo inter-sucursales pendientes de recepción.
2. **Ausencia de Tarifario y Parámetros Financieros Dinámicos:** Las comisiones de remesas, los límites de monto por operación en ventanilla y el Tipo de Cambio oficial del día (PEN / USD) están cableados o se pactan manualmente sin una parametrización centralizada por el administrador.
3. **Falta de Bitácora Centralizada de Auditoría:** Pese a la inmutabilidad (`RN-AUD-01`, no hay borrado físico), el Administrador no cuenta con una vista única donde auditar anulaciones (remesas, movimientos de caja, operaciones de agente), notas de crédito y la trazabilidad de códigos PIN de autorización.
4. **Módulos Transaccionales Clave Pendientes:** El historial general de remesas (`/remesas/historial`, MOD-05) y los reportes consolidados (`/reportes/*`, MOD-18) se encuentran actualmente como componentes vacíos (`Blank.jsx`).

---

## 2. Propuesta de Módulos de Control y Administración

Para otorgar al Administrador el control operativo, financiero y de seguridad, se propone organizar la administración en **4 módulos especializados**:

```mermaid
flowchart TD
    Admin["Administrador del Sistema / Operaciones"]
    
    subgraph M1["Módulo 1: Torre de Control y Supervisión Global de Cajas"]
        M1A["Monitoreo multi-sucursal en vivo"]
        M1B["Detección y Cierre Administrativo de Cajas Huérfanas"]
        M1C["Alertas de Techo Máximo de Efectivo en Gaveta"]
        M1D["Control de Traslados Inter-sucursal y Bóveda"]
    end

    subgraph M2["Módulo 2: Parámetros del Sistema, Tarifarios y Límites"]
        M2A["Matriz de Comisiones de Remesas (Tramos / % / Fija)"]
        M2B["Tipo de Cambio Oficial Diario (PEN / USD)"]
        M2C["Límites Operativos y Umbrales de Autorización por PIN"]
    end

    subgraph M3["Módulo 3: Consola Central de Auditoría y Seguridad"]
        M3A["Bitácora de Anulaciones y Contra-asientos"]
        M3B["Trazabilidad de Códigos PIN (Emitidos vs Consumidos)"]
        M3C["Historial de Sesiones Forzadas y Alertas"]
    end

    subgraph M4["Módulo 4: Consulta Transaccional Global e Historial"]
        M4A["Buscador Maestro de Remesas (MOD-05)"]
        M4B["Reimpresión de Comprobantes y Disputas de Clientes"]
        M4C["Consolidado de Agentes y Cuentas Bancarias"]
    end

    Admin --> M1
    Admin --> M2
    Admin --> M3
    Admin --> M4
```

### Alcance Detallado de Cada Módulo:

### Módulo 1: Torre de Control y Supervisión Global de Cajas y Bóveda
- **Monitoreo Multi-Sede:** Vista general tipo grid o cards con el estado de cada sucursal (caja abierta, cerrada o sin abrir hoy), cajero a cargo, hora de apertura, saldo inicial y efectivo acumulado en tiempo real.
- **Gestión de Cajas Huérfanas:** Panel de advertencia y herramienta para forzar el arqueo y cierre administrativo de cajas olvidadas de días previos, registrando al administrador como responsable del cierre.
- **Techo de Efectivo en Gaveta:** Configuración de alerta visual cuando una caja supere el umbral máximo de seguridad permitido (ej. S/ 10,000), notificando que debe evacuarse efectivo hacia bóveda o cuenta bancaria.
- **Traslados en Tránsito:** Monitoreo y confirmación de recepción de envíos de efectivo entre sedes o entre cajas y corresponsales.

### Módulo 2: Configuración de Parámetros Globales, Tarifario y Límites
- **Tarifario de Remesas:** Matriz parametrizable por empresa donde se defina la comisión según el rango del monto enviado (ej. tramos de S/ 0 a S/ 500 = S/ 5.00; más de S/ 500 = 1.2%), o comisiones compartidas entre sucursal origen y destino.
- **Tipo de Cambio Oficial (PEN / USD):** Registro diario del valor de compra y venta fijado por el Administrador, el cual se aplicará automáticamente en ventanilla para transacciones bimoneda.
- **Umbrales de Riesgo:** Monto límite a partir del cual el sistema exige obligatoriamente un código PIN de autorización para registrar un giro, pago o movimiento manual de caja.

### Módulo 3: Centro de Auditoría y Trazabilidad Transaccional
- **Consola de Anulaciones:** Vista de todas las operaciones anuladas del sistema (remesas, movimientos de caja, operaciones de agente corresponsal, comprobantes fiscales), mostrando: usuario, sucursal, fecha/hora, número de operación y motivo de anulación.
- **Monitor de Códigos PIN de Autorización:** Auditoría de cada PIN generado (MOD-19), con estado (`ACTIVO`, `CONSUMIDO`, `EXPIRADO`, `REVOCADO`), qué supervisor lo emitió, a qué cajero se destinó, y el número exacto de transacción en la que fue consumido.
- **Auditoría de Acceso y Sesiones:** Registro de inicios de sesión, cierres forzados de sesiones bloqueadas y cambios de contraseñas.

### Módulo 4: Consulta Transaccional Global e Historial Maestro (MOD-05 y Reportes)
- **Buscador Maestro de Remesas (`/remesas/historial`):** Búsqueda multicriterio (por clave de remesa, DNI del remitente, DNI del beneficiario, rango de fechas, sucursal de origen o destino, y estado: `REGISTRADA`, `COBRADA_TOTAL`, `COBRADA_PARCIAL`, `ANULADA`).
- **Trazabilidad de la Remesa:** Detalle completo de una operación: fecha de recepción, fracciones cobradas, medios de pago utilizados (efectivo, agente, cuenta empresa), comprobante emitido y ticket reimprimible.

---

## 3. Matriz de Prioridad: ¿Qué resolver primero?

Para avanzar de manera incremental, el usuario/product owner debe elegir por cuál de estos 4 módulos comenzar:

| Opción | Módulo Propuesto | Justificación Operativa |
| :---: | :--- | :--- |
| **Opción A** | **Torre de Control y Supervisión Global de Cajas** | **Mayor impacto operativo inmediato:** Resuelve el control del dinero en gavetas, las cajas huérfanas de días anteriores y la supervisión de las sedes. |
| **Opción B** | **Parámetros del Sistema y Tarifario de Remesas** | **Mayor impacto financiero:** Automatiza el cálculo de comisiones de giros, tipo de cambio y elimina la fijación arbitraria de tarifas en ventanilla. |
| **Opción C** | **Historial y Buscador Transaccional Global** | **Mayor impacto en soporte/cliente:** Reemplaza `Blank.jsx` en `/remesas/historial` y permite atender reclamos, consultar pagos y reimprimir vouchers. |
| **Opción D** | **Consola Central de Auditoría y Trazabilidad** | **Mayor impacto en seguridad/riesgo:** Centraliza el monitoreo de anulaciones, notas de crédito y consumo de PINs. |

---

## 4. Cuestionario de Reglas de Negocio a Responder

Antes de proceder a la programación, se deben responder las siguientes preguntas clave según el módulo seleccionado:

### Preguntas para el Módulo 1 (Supervisión de Cajas):
1. **Cierre Administrativo Forzado:** Si un cajero no cerró su caja y se retira de la sede, ¿el Administrador puede cerrar la caja de forma forzada remotamente desde su panel con el saldo teórico, o es mandatorio realizar un conteo físico de denominaciones (arqueo ciego)?
2. **Techo Máximo de Efectivo en Gaveta:** ¿Debe existir un límite máximo de efectivo por caja (ej. S/ 8,000 o S/ 10,000)? Si la caja supera ese monto, ¿el sistema solo muestra una advertencia visual o debe bloquear transacciones hasta que se realice un traslado a bóveda/banco?
3. **Aprobación de Traslados Inter-sucursal:** Cuando la Sucursal A traslada efectivo a la Sucursal B, ¿el dinero debe figurar como `"EN TRÁNSITO"` hasta que el cajero de la Sucursal B acepte la recepción, o el abono es inmediato?

### Preguntas para el Módulo 2 (Tarifarios y Parámetros):
4. **Cálculo de Comisiones de Remesas:** ¿Cómo se cobra la comisión del giro?
   - ¿Tramos fijos (ej. S/ 1 - 200 = S/ 5.00, S/ 201 - 500 = S/ 8.00)?
   - ¿Porcentaje plano (ej. 1.5% del monto)?
   - ¿Mixto (porcentaje con comisión mínima obligatoria)?
5. **Tipo de Cambio Oficial (PEN/USD):** ¿El tipo de cambio del día lo define el Administrador a primera hora para todas las sucursales, o se permite negociar tipos de cambio preferenciales en ventanilla previa autorización por PIN?

---

## 5. Plan de Trabajo por Fases Técnicas

Una vez acordada la prioridad y aprobadas las reglas de negocio, se ejecutará el siguiente ciclo de implementación:

```
[Fase 1: Especificación y Aprobación Funcional]
 └── Validación de respuestas a las reglas de negocio.
 └── Incorporación formal en REGLAS_NEGOCIO.md con códigos RN identificables.

[Fase 2: Arquitectura de Base de Datos (PostgreSQL en Supabase)]
 └── Tablas DDL necesarias con precisión numeric(12,2) y campos de auditoría (created_by, updated_at).
 └── Procedimientos almacenados atómicos en src/database/ sin borrado físico (NO DELETE).
 └── Aislamiento estricto por id_empresa (multi-tenant).

[Fase 3: Capa de Servicios Frontend]
 └── Creación o extensión de servicios en src/services/ con validación y manejo desacoplado de errores.
 └── Soporte para Supabase Realtime (si aplica para notificaciones o monitor en vivo).

[Fase 4: Interfaz de Usuario CoreUI]
 └── Vistas modulares en src/views/ respetando Dark Mode nativo.
 └── Uso estricto de componentes comunes: CardGenerico, DataTableGenerico, SelectGenerico y validaciones de src/utils/validaciones.js.
 └── Cero diálogos nativos del navegador (window.alert/confirm reemplazados por CModal y CAlert).

[Fase 5: Pruebas, Verificación y Documentación]
 └── Pruebas de integración E2E.
 └── Actualización incremental de ESTADO_PROYECTO.md, MODULOS.md y creación de docs/modulos/nombre_modulo.md con fecha y hora.
```

---

## 6. Próximo Paso para la Siguiente Sesión

Al abrir el proyecto desde la nueva PC:
1. Revisar este archivo [`docs/PLAN_CONTROL_ADMINISTRADOR.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/PLAN_CONTROL_ADMINISTRADOR.md).
2. Responder a las preguntas de la sección 3 (seleccionar prioridad: A, B, C o D) y sección 4 (reglas de negocio específicas).
3. Comenzar de inmediato con la **Fase 1 y Fase 2** del módulo seleccionado.

