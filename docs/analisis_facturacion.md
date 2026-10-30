# Análisis Funcional y Propuesta Técnica — Módulo de Facturación (MOD-16)

**Última actualización:** 2026-10-30 09:24 (-05:00) · **Estado:** Fase F0 y Fase F1 completadas — **Propuesta de Fase F2 lista para aprobación**

---

## 1. Diagnóstico Inicial del Estado Actual

### 1.1 Elementos existentes en el proyecto

| Capa  | Elemento                                                                                                                                                                           | Estado                          |
| :---- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------ |
| BD    | `tipo_comprobante` (por empresa, `es_fiscal`, `genera_correlativo`)                                                                                                                | Existe                          |
| BD    | `numeracion_comprobantes` (serie por empresa + sucursal + tipo, `correlativo_actual`)                                                                                              | Existe                          |
| BD    | `comprobantes` (montos gravado/exonerado/inafecto/IGV, `estado_sunat`, `hash_cpe`, `xml_url`, `cdr_url`, referencia a remesa/agente/mov. caja, NC por `id_comprobante_referencia`) | Tabla creada, sin SP de emisión |
| BD    | `comprobantes_detalle` (líneas, `tipo_afectacion_igv`, unidad `ZZ`)                                                                                                                | Tabla creada, sin uso           |
| SQL   | [`crud_tickets_comprobantes.sql`](../src/database/crud_tickets_comprobantes.sql): CRUD de tipos y series                                                                           | Operativo                       |
| Front | [`ComprobantesAdmin.jsx`](../src/views/admin/ComprobantesAdmin.jsx) + [`comprobantesService.js`](../src/services/comprobantesService.js)                                           | Operativo                       |
| Rutas | `/facturacion/emitir`, `/facturacion/historial`, `/reportes/facturacion` → `Blank`                                                                                                 | Pendiente                       |

### 1.2 Brechas detectadas en el código existente

1. **Enums no declarados en el DDL:** `comprobantes` usa `forma_pago_comprobante` y `estado_cpe_sunat`, que no están definidos en [`schema_remesas.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/schema_remesas.sql#L537-L584).
2. **Aislamiento multi-empresa incompleto (`RN-LOG-02`):**
   - `sp_listar_tipos_comprobante` y `sp_guardar_tipo_comprobante` aceptan `p_id_empresa` externo en lugar de usar exclusivamente la empresa del token.
   - `sp_cambiar_estado_tipo_comprobante`, `sp_listar_numeracion_comprobantes`, `sp_guardar_numeracion_comprobante` y `sp_eliminar_numeracion_comprobante` no validan que el registro pertenezca a la empresa de la sesión.
   - `sp_obtener_tipos_comprobante` no exige token.
   - `comprobantesService.js` tiene _fallback_ que consulta tablas directamente sin token, y `ComprobantesAdmin.jsx` conserva referencias a `rol === 'SUPERADMIN'`.
3. **Correlativo editable sin control:** `sp_guardar_numeracion_comprobante` permite fijar `correlativo_actual` hacia atrás y cambiar serie/sucursal aunque ya existan comprobantes emitidos.
4. **Falta asignación atómica de correlativo** (`SELECT ... FOR UPDATE`) para emisión concurrente.
5. **`comprobantes_detalle` con `ON DELETE CASCADE`:** contradice `RN-AUD-01` (debe ser `RESTRICT`).
6. **Faltan campos en `comprobantes`:** `id_sucursal`, `id_caja`, datos de anulación (motivo, usuario, fecha) y **snapshot inmutable del cliente** (tipo/nº documento, nombre/razón social, dirección).
7. **`tipo_comprobante` sin código SUNAT** (`01` Factura, `03` Boleta, `07` NC, `08` ND, `00` Ticket interno).

---

## 2. Resumen de Reglas de Negocio Acordadas (Fase F0 Cerrada)

El detalle completo está documentado en [`docs/modulos/facturacion.md`](./modulos/facturacion.md) y [`docs/REGLAS_NEGOCIO.md`](./REGLAS_NEGOCIO.md):

| Bloque                      | Reglas                    | Decisión Acordada                                                                                                                                                                                                                                                                                                                                                                   |
| :-------------------------- | :------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Alcance**              | `RN-FAC-01` a `RN-FAC-03` | Registro interno ahora (preparado para OSE/PSE en F7). Único objeto facturable: **comisión de la remesa** (`remesas.comision > 0`). Tipos: Boleta (`03`), Factura (`01`), Nota de Crédito (`07`), Nota de Débito (`08`) y Ticket interno no fiscal (`00`).                                                                                                                          |
| **B. Disparadores**         | `RN-FAC-04` a `RN-FAC-07` | Emisión **manual posterior** desde `/facturacion/emitir` sin límite de tiempo. Relación 1 a 1 con la remesa (sin agrupación y máximo 1 comprobante vigente por remesa).                                                                                                                                                                                                             |
| **C. Cliente**              | `RN-FAC-08` a `RN-FAC-11` | Adquirente identificado obligatorio (`id_cliente NOT NULL`, por defecto el remitente, cambiable a otro cliente del padrón; bloquea `BLOQUEADO`, advierte `OBSERVADO`). Factura exige RUC validado localmente (11 dígitos + prefijo + módulo 11). **Snapshot inmutable** del cliente en `comprobantes`.                                                                              |
| **D. Impuestos**            | `RN-FAC-12` a `RN-FAC-15` | `remesas.comision` **ya incluye IGV**. Afectación (`10` Gravada por defecto, `20` Exonerada, `30` Inafecta) y `porcentaje_igv` (`18.00%` por defecto) configurables por empresa. `base = ROUND(total / (1 + tasa/100), 2)` e `igv = total - base`. Ticket interno no desglosa IGV. Moneda igual a `remesas.moneda` (en `USD` exige `tipo_cambio > 0`).                              |
| **E. Numeración**           | `RN-FAC-16` a `RN-FAC-18` | Series por `(id_empresa, id_sucursal, id_tipo_comprobante, serie)` usando la sucursal origen de la remesa. Solo `ADMIN` administra tipos/series; con emitidos se bloquea cambiar serie/sucursal y el correlativo solo avanza (`SELECT ... FOR UPDATE`, 8 dígitos). Soporte de **series físicas de contingencia** (`es_contingencia = true`) con correlativo digitado por el cajero. |
| **F. Anulación**            | `RN-FAC-19` a `RN-FAC-22` | Factura/Boleta se anulan con **Nota de Crédito** (sin límite de días); Ticket interno pasa a `ANULADO` con motivo (solo el mismo día). `ADMIN`/`SUPERVISOR` directo; `CAJERO` requiere PIN (`ANULACION_COMPROBANTE` o `GENERICO`). `sp_anular_remesa` bloquea si tiene Factura/Boleta vigente y anula automáticamente el Ticket interno del día. Comprobantes son 100% inmutables.  |
| **G. Caja y Roles**         | `RN-FAC-23` a `RN-FAC-24` | `CAJERO` requiere caja `ABIERTA` hoy (`id_caja` vinculado); `ADMIN`/`SUPERVISOR` operan sin requerir caja abierta. No impacta `movimientos_caja`. Forma de pago siempre `CONTADO`. En Historial/Reportes, `CAJERO` ve su sucursal y `ADMIN`/`SUPERVISOR` toda la empresa.                                                                                                           |
| **H. Impresión y Reportes** | `RN-FAC-25` a `RN-FAC-26` | Impresión/descarga en **Ticket térmico 80 mm** (`configuracion_ticket` + QR fiscal) y **A4 PDF**, envío rápido por WhatsApp, y **Registro de Ventas** exportable a CSV/Excel en `/reportes/facturacion`.                                                                                                                                                                            |

---

## 3. Plan de Trabajo por Fases

```mermaid
flowchart LR
    F0["F0 Definición de reglas (Completada)"] --> F1["F1 Blindaje catálogo existente"]
    F1 --> F2["F2 Modelo de datos y SPs de emisión"]
    F2 --> F3["F3 facturacionService.js"]
    F3 --> F4["F4 UI Emitir + impresión"]
    F4 --> F5["F5 Integración con Remesas"]
    F5 --> F6["F6 Historial, anulación y NC"]
    F6 --> F7["F7 Integración SUNAT/OSE/PSE"]
    F6 --> F8["F8 Reportes"]
```

---

## 4. Propuesta de Implementación — Fase F1: Blindaje del Catálogo de Tipos y Series

> [!IMPORTANT]
> Siguiendo la regla de trabajo incremental, se presenta primero la propuesta de la **Fase F1** para aprobación antes de modificar código o SQL.

### 4.1 Cambios en Base de Datos (`schema_remesas.sql` y `crud_tickets_comprobantes.sql`)

1. **Nuevas columnas de catálogo (`tipo_comprobante` y `numeracion_comprobantes`):**
   - `tipo_comprobante.codigo_sunat varchar(2) NOT NULL DEFAULT '00'` (`'01'` Factura, `'03'` Boleta, `'07'` Nota de Crédito, `'08'` Nota de Débito, `'00'` Ticket interno no fiscal).
   - `numeracion_comprobantes.es_contingencia boolean NOT NULL DEFAULT false` (`RN-FAC-18`: distingue series automáticas de talonarios físicos de contingencia).
   - `numeracion_comprobantes.activo boolean NOT NULL DEFAULT true` (para poder desactivar una serie agotada sin borrarla).
2. **Integridad referencial en detalle (`RN-AUD-01`):**
   - Cambiar la FK `comprobantes_detalle_id_comprobante_fkey` de `ON DELETE CASCADE` a `ON DELETE RESTRICT`.
3. **Blindaje Multi-Tenant y de Rol en Procedimientos Almacenados (`RN-LOG-02`, `RN-FAC-17`):**
   - `sp_listar_tipos_comprobante(p_token)`: obtiene `v_empresa` exclusivamente de `fn_validar_token(p_token)` (ignora cualquier `p_id_empresa` foráneo), e incluye `codigo_sunat` y `total_emitidos`.
   - `sp_guardar_tipo_comprobante`: exige `rol = 'ADMIN'` en la empresa del token; guarda `codigo_sunat`; si el tipo ya tiene comprobantes emitidos, impide cambiar `codigo_sunat` o `es_fiscal`.
   - `sp_cambiar_estado_tipo_comprobante`: exige `rol = 'ADMIN'` y valida pertenencia a `v_empresa`.
   - `sp_listar_numeracion_comprobantes(p_token, p_id_tipo_comprobante, p_id_sucursal)`: filtra estrictamente por `nc.id_empresa = v_empresa` y retorna `es_contingencia`, `activo`, `total_emitidos` y `max_correlativo_emitido`.
   - `sp_guardar_numeracion_comprobante`:
     - Exige `rol = 'ADMIN'` y verifica que `p_id_sucursal` y `p_id_tipo_comprobante` pertenezcan a `v_empresa`.
     - Si la serie ya tiene comprobantes emitidos en `comprobantes`, **bloquea** cambiar `id_sucursal`, `serie` o `es_contingencia`, y valida que `p_correlativo_actual >= max_correlativo_emitido` (prohibido retroceder el correlativo).
   - `sp_eliminar_numeracion_comprobante`: exige `rol = 'ADMIN'`, valida pertenencia a `v_empresa` y verifica que no tenga comprobantes emitidos.

### 4.2 Cambios en Servicio Frontend ([`comprobantesService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/comprobantesService.js))

- Eliminar los _fallbacks_ inseguros que consultaban `.from('tipo_comprobante')` y `.from('numeracion_comprobantes')` sin `token`.
- Enviar `codigo_sunat` en `guardarTipoComprobante` y `es_contingencia` / `activo` en `guardarNumeracion`.

### 4.3 Cambios en Vista ([`ComprobantesAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/ComprobantesAdmin.jsx))

- Eliminar toda referencia obsoleta a `rol === 'SUPERADMIN'` y el selector de empresas foráneas (`RN-LOG-02`).
- Restringir los botones de crear/editar/eliminar tipos y series a `rol === 'ADMIN'` (`RN-FAC-17`), dejando modo lectura para otros roles que accedan a la vista.
- Agregar en el modal de Tipo de Comprobante el selector de **Código / Naturaleza Fiscal** (`01 - Factura`, `03 - Boleta de Venta`, `07 - Nota de Crédito`, `08 - Nota de Débito`, `00 - Ticket / Nota Interna`).
- Agregar en el modal de Serie el switch **¿Es serie física de contingencia (talonario manual)?** (`es_contingencia`) y deshabilitar la edición de Sucursal/Serie cuando `total_emitidos > 0`, fijando `min={max_correlativo_emitido}` en el input de correlativo.
- Corregir las clases fijas `bg-light text-dark` y `alert-light` para compatibilidad con **Modo Oscuro**.
