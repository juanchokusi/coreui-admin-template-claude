# Módulo: Políticas y Parámetros Globales (MOD-22)

**Fecha de Creación / Actualización:** 2026-11-04 17:42:00-05:00  
**Estado:** Operativo (100% Verificado en Vivo - Fases B1, B2 y B3)  
**Ruta Frontend:** `/admin/parametros`  
**Vistas y Componentes:**  
- [`PoliticasParametrosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/parametros/PoliticasParametrosAdmin.jsx) (Contenedor maestro con pestañas para Pizarra T/C, Tarifario y Umbrales PIN)
- [`PizarraTipoCambio.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/parametros/PizarraTipoCambio.jsx) (Pizarra de T/C Compra, Venta, Remesas, Alerta de Herencia y Grilla de Histórico)
- [`TarifarioRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/parametros/TarifarioRemesas.jsx) (Consola administrativa de tramos tarifarios, comisiones fijas/porcentuales/mixtas y conmutador de estado activo)
- [`UmbralesSupervisionPin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/parametros/UmbralesSupervisionPin.jsx) (Consola de configuración de umbrales máximos por empresa y tolerancia de arqueo, regla 0.00 = sin límite)
- [`FormularioNuevaRemesa.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/FormularioNuevaRemesa.jsx) (Integración en ventanilla con T/C protegido, cálculo reactivo de comisión sugerida y validación preventiva de umbral por PIN)  
**Servicio Principal:** [`src/services/parametrosService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/parametrosService.js)  
**Tablas BD:** `tipo_cambio_diario`, `tarifario_comisiones_remesas`, `politicas_empresa`, `auditoria_sesiones`, `codigos_autorizacion`  
**Archivo SQL Modular:** [`crud_parametros.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/crud_parametros.sql)

---

## 1. Propósito y Alcance

Centralizar las directrices y reglas financieras dinámicas que rigen sobre toda la red de sucursales y ventanillas, eliminando valores estáticos o cableados en código (*hardcoded*):
1. **Fase B1 (Completada y Verificada):** Pizarra de Tipo de Cambio Oficial Diario (PEN ↔ USD), herencia preventiva ante ausencia de cotización matutina y blindaje de edición en ventanilla mediante PIN.
2. **Fase B2 (Completada y Verificada):** Matriz de Tarifas y Comisiones de Remesas (escalones por tramos de envío, modalidades FIJO, PORCENTUAL y MIXTO, cálculo reactivo unificado en PEN y soporte de conversión USD).
3. **Fase B3 (Implementada y Compilada):** Umbrales de Supervisión y Límites Operativos por PIN (envíos, pagos, egresos de caja, operaciones de agente bancario y tolerancia de descuadre en arqueo; 0.00 = sin límite).

---

## 2. Reglas de Negocio Implementadas

### RN-PAR-01: Registro Diario de Tipo de Cambio Multi-Tenant
- El Administrador o Supervisor fija las tasas de cambio oficiales de la empresa para cada jornada:
  - **T/C Compra:** Tasa oficial para compra de divisa extranjera (`compra numeric(10,4)`).
  - **T/C Venta:** Tasa oficial para venta de divisa extranjera (`venta numeric(10,4)`).
  - **T/C Remesas:** Tasa oficial pactada aplicable a la liquidación o cobro de remesas internacionales/nacionales (`tc_remesas numeric(10,4)`). Por defecto hereda el T/C Compra a menos que se active una cotización preferencial.
- Toda cotización queda aislada por `id_empresa` con clave única compuesta `(id_empresa, fecha)`.

### RN-PAR-02: Herencia Automática de Última Tasa con Alerta Preventiva
- Si al abrirse la jornada ningún Administrador ha cargado la cotización de hoy, el sistema **no detiene la ventanilla**:
  - `sp_obtener_tipo_cambio_vigente` toma automáticamente la última tasa activa registrada en fechas previas.
  - Retorna el indicador `es_del_dia: false`.
  - La interfaz de ventanilla y la pizarra de control despliegan una alerta preventiva amarilla advirtiendo la fecha de origen de la tasa.

### RN-PAR-03: Tasa Oficial Bloqueada en Ventanilla y Desbloqueo por PIN
- En el registro de operaciones en dólares ([`FormularioNuevaRemesa.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/FormularioNuevaRemesa.jsx)), el campo T/C se precarga automáticamente y permanece en **modo lectura protegido**.
- Queda prohibida la alteración casual del T/C por parte del cajero.
- Si por negociación autorizada se requiere un T/C especial, el cajero debe ingresar un **PIN de supervisor de 6 dígitos** (`CAMBIO_TIPO_CAMBIO` / `GENERICO`) para desbloquear el campo.

### RN-PAR-04: Matriz Unificada de Tarifas de Remesas en Soles (PEN)
- La matriz de comisiones se configura íntegramente en Soles (PEN).
- Si el usuario registra una remesa en Dólares (USD), el sistema toma el T/C oficial vigente para convertir el monto a PEN, evalúa el tramo correspondiente en la matriz, y finalmente reconvierte la comisión calculada a Dólares con 2 decimales exactos.

### RN-PAR-05: Modalidades de Cálculo de Comisión
- Cada tramo tarifario admite una de tres modalidades:
  1. **FIJO:** Se cobra un valor fijo en Soles (ej. S/ 5.00).
  2. **PORCENTUAL:** Se cobra un porcentaje del giro (ej. 3.00%).
  3. **MIXTO:** Se cobra un monto fijo base más un porcentaje del giro (ej. S/ 5.00 + 2.00%).

### RN-PAR-06: Sugerencia Automática vs Flexibilidad de Negociación en Ventanilla
- Al tipear el monto del giro en ventanilla, el sistema calcula de inmediato la comisión sugerida según el tramo de la matriz y marca el input con el badge **"Sugerida (Matriz)"**.
- Si el cajero pacta un cobro especial con el cliente, puede editar el monto de la comisión directamente sin bloquear la operación; la interfaz cambia la insignia a **"Manual / Negociada"** y ofrece un botón rápido para **"Restablecer Matriz"**.

### RN-PAR-07: Umbrales y Límites Operativos por PIN de Supervisor (2026-11-04 17:35:00-05:00)
- **Configuración Dinámica por Empresa:** En la tabla `politicas_empresa` se gestionan los 5 umbrales monetarios clave:
  1. `max_monto_envio_remesa`: Tope máximo por remesa emitida.
  2. `max_monto_pago_remesa`: Tope máximo por remesa desembolsada en ventanilla.
  3. `max_monto_egreso_caja`: Tope máximo por egreso manual de efectivo en caja.
  4. `max_monto_agente`: Tope máximo por transacción en agente bancario corresponsal.
  5. `tolerancia_descuadre_caja`: Margen de diferencia física admisible por redondeo antes de bloquear el arqueo.
- **Regla del Cero (Sin Límite):** Todo umbral con valor `0.00` opera en modo libre (sin requerir autorización ni PIN).
- **Valores por Defecto:** Al inicializarse las políticas de una empresa, todos los umbrales arrancan en `0.00` (sin límite).
- **Bloqueo y PIN en Ventanilla:** Si el monto de una operación excede el umbral configurado (`> 0.00`), el formulario activa el bloqueo preventivo y despliega la solicitud de código PIN de supervisor de 6 dígitos (`codigos_autorizacion`), asentando la trazabilidad en auditoría.

---

## 3. Procedimientos Almacenados en PostgreSQL

### 3.1. Tablas en `crud_parametros.sql`
```sql
-- 1. Pizarra de Tipos de Cambio
CREATE TABLE IF NOT EXISTS tipo_cambio_diario (
    id_tipo_cambio BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_empresa BIGINT NOT NULL REFERENCES empresas(id_empresa) ON DELETE RESTRICT,
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    compra NUMERIC(10,4) NOT NULL CHECK (compra > 0),
    venta NUMERIC(10,4) NOT NULL CHECK (venta > 0),
    tc_remesas NUMERIC(10,4) NOT NULL CHECK (tc_remesas > 0),
    activo BOOLEAN NOT NULL DEFAULT true,
    observaciones TEXT,
    created_by BIGINT REFERENCES empleados(id_empleado),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (id_empresa, fecha)
);

-- 2. Matriz de Comisiones de Remesas
CREATE TABLE IF NOT EXISTS tarifario_comisiones_remesas (
    id_tarifa BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_empresa BIGINT NOT NULL REFERENCES empresas(id_empresa) ON DELETE RESTRICT,
    monto_min NUMERIC(12,2) NOT NULL CHECK (monto_min >= 0),
    monto_max NUMERIC(12,2) NOT NULL CHECK (monto_max >= monto_min),
    tipo_calculo VARCHAR(20) NOT NULL CHECK (tipo_calculo IN ('FIJO', 'PORCENTUAL', 'MIXTO')),
    comision_fija NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (comision_fija >= 0),
    porcentaje NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (porcentaje >= 0),
    descripcion VARCHAR(150),
    activo BOOLEAN NOT NULL DEFAULT true,
    orden INT NOT NULL DEFAULT 0,
    created_by BIGINT REFERENCES empleados(id_empleado),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 3. Políticas y Umbrales Operativos de Supervisión
CREATE TABLE IF NOT EXISTS politicas_empresa (
    id_politica BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_empresa BIGINT NOT NULL REFERENCES empresas(id_empresa) ON DELETE RESTRICT UNIQUE,
    max_monto_envio_remesa NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (max_monto_envio_remesa >= 0),
    max_monto_pago_remesa NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (max_monto_pago_remesa >= 0),
    max_monto_egreso_caja NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (max_monto_egreso_caja >= 0),
    max_monto_agente NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (max_monto_agente >= 0),
    tolerancia_descuadre_caja NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (tolerancia_descuadre_caja >= 0),
    updated_by BIGINT REFERENCES empleados(id_empleado),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
```

### 3.2. Funciones RPC
1. `sp_guardar_tipo_cambio(p_token, p_fecha, p_compra, p_venta, p_tc_remesas, p_observaciones)`
2. `sp_obtener_tipo_cambio_vigente(p_token, p_fecha)`
3. `sp_listar_historial_tipo_cambio(p_token, p_limite)`
4. `sp_guardar_tarifa_remesa(p_token, p_id_tarifa, p_monto_min, p_monto_max, p_tipo_calculo, p_comision_fija, p_porcentaje, p_descripcion, p_orden, p_activo)`
5. `sp_listar_tarifario_remesas(p_token)`
6. `sp_calcular_comision_remesa(p_token, p_monto, p_moneda, p_tipo_cambio)`
7. `sp_cambiar_estado_tarifa_remesa(p_token, p_id_tarifa, p_activo)`
8. `sp_obtener_politicas_empresa(p_token)`
9. `sp_guardar_politicas_empresa(p_token, p_max_envio, p_max_pago, p_max_egreso, p_max_agente, p_tolerancia_caja)`

---

## 4. Pruebas Realizadas y Verificación

1. **Compilación Limpia:** `npm run build` ejecutado exitosamente con 0 errores (4.14s), generando los bundles actualizados `PoliticasParametrosAdmin-CH94mNCT.js` (36.12 kB) y `ReceptorRemesas-DrOZ8eg2.js` (61.87 kB).
2. **Estandarización CoreUI:** Empleo estricto de `CardGenerico`, `DataTableGenerico`, `CModal`, `CBadge`, `CAlert`, `CSpinner` y `CButton`, sin diálogos nativos del navegador.
3. **Manejo Monetario y Aislamiento:** Cálculos exactos con 2 decimales para comisiones y umbrales, y 4 decimales para divisas (`numeric(10,4)`), con aislamiento absoluto por `id_empresa`.
4. **Pruebas en Vivo (2026-11-04 17:42:00-05:00):** Confirmado en Supabase y navegador el funcionamiento integral de las 3 fases (B1 Pizarra T/C, B2 Tarifario de comisiones y B3 Umbrales y límites operativos por PIN con regla `0.00 = sin límite`). Módulo 100% OPERATIVO.

