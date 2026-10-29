# Módulo de Facturación (MOD-16)

**Estado:** Fase F0 Completada (2026-10-29 15:51) — Pendiente aprobación e implementación de Fase F1
**Creado:** 2026-10-29 15:00 (-05:00)
**Última actualización:** 2026-10-29 15:51 (-05:00)

> Este documento registra de forma incremental las reglas de negocio aprobadas (`RN-FAC-01` a `RN-FAC-26`), el diagnóstico técnico y el avance por fases del módulo de Comprobantes y Facturación.
>
> **Punto de Reanudación (Handoff entre equipos):**
> - **Completado:** Fase F0 al 100% (26 reglas `RN-FAC-01` a `RN-FAC-26` cerradas).
> - **Código / SQL modificado hasta ahora:** Ninguno (solo documentación en `docs/`).
> - **Siguiente paso inmediato al retomar:** Revisar/aprobar e implementar la **Fase F1 (Blindaje del Catálogo de Tipos y Series)** descrita en la Sección 5 de este documento y en [`docs/analisis_facturacion.md`](../analisis_facturacion.md).

---

## Historial de actualizaciones

| Fecha y hora | Cambio |
| :--- | :--- |
| 2026-10-29 15:00 (-05:00) | Se crea el documento con el diagnóstico inicial, el plan por fases aprobado y las preguntas pendientes de la Fase F0. |
| 2026-10-29 15:02 (-05:00) | Se define RN-FAC-01 (A1): registro interno ahora, preparado para OSE/PSE en F7. |
| 2026-10-29 15:03 (-05:00) | Se define RN-FAC-02 (A2): solo se factura la comisión de la remesa. A3, D3 y G2 dejan de aplicar. |
| 2026-10-29 15:04 (-05:00) | Se define RN-FAC-03 (A4): Boleta, Factura, Nota de Crédito, Nota de Débito y Ticket interno. Bloque A cerrado. |
| 2026-10-29 15:06 (-05:00) | Se define RN-FAC-04 (B1): emisión manual posterior desde `/facturacion/emitir`. |
| 2026-10-29 15:07 (-05:00) | Se define RN-FAC-05 (B2): emisión sin límite de tiempo. |
| 2026-10-29 15:08 (-05:00) | Se define RN-FAC-06 (B3): máximo un comprobante vigente por remesa; se reemplaza previa Nota de Crédito. |
| 2026-10-29 15:09 (-05:00) | Se define RN-FAC-07 (B4): un comprobante por remesa, sin agrupación. Bloque B cerrado. |
| 2026-10-29 15:10 (-05:00) | Se define RN-FAC-08 (C1): adquirente por defecto el remitente, modificable a otro cliente del padrón. |
| 2026-10-29 15:11 (-05:00) | RN-FAC-08: se agrega bloqueo para clientes `BLOQUEADO` y advertencia para `OBSERVADO`. |
| 2026-10-29 15:14 (-05:00) | Se define RN-FAC-09 (C2): validación local de RUC (11 dígitos, prefijos 10/15/16/17/20 y dígito verificador módulo 11), sin servicio externo. |
| 2026-10-29 15:15 (-05:00) | Se define RN-FAC-10 (C3): todo comprobante exige un cliente identificado del padrón (`id_cliente NOT NULL`); no existe "Clientes Varios" sin documento. |
| 2026-10-29 15:19 (-05:00) | Se define RN-FAC-11 (C4): snapshot inmutable de datos del cliente en `comprobantes`. Bloque C cerrado. |
| 2026-10-29 15:20 (-05:00) | Se define RN-FAC-12 (D1): `remesas.comision` ya incluye IGV (es el `monto_total` del comprobante). |
| 2026-10-29 15:21 (-05:00) | Se define RN-FAC-13 (D2): afectación del IGV configurable por empresa (por defecto Gravada 18%, opción Exonerada o Inafecta); sin desglose de IGV en Ticket interno. |
| 2026-10-29 15:23 (-05:00) | Se define RN-FAC-14 (D4 y D5): tasa de IGV parametrizable por empresa (por defecto 18.00%) y cálculo `base = ROUND(total / (1 + tasa/100), 2)`, `igv = total - base`. |
| 2026-10-29 15:25 (-05:00) | Se define RN-FAC-15 (D6): moneda igual a `remesas.moneda`, `tipo_cambio` obligatorio en USD y bloqueo si `comision <= 0`. Bloque D cerrado. |
| 2026-10-29 15:27 (-05:00) | Se define RN-FAC-16 (E1): series por `(id_empresa, id_sucursal, id_tipo_comprobante)`; se factura con la serie de la sucursal de origen de la remesa (CAJERO: su sucursal activa; ADMIN/SUPERVISOR: puede elegir sucursal origen). |
| 2026-10-29 15:28 (-05:00) | Se define RN-FAC-17 (E2): solo ADMIN administra tipos y series; con comprobantes emitidos se bloquea editar serie/sucursal y el correlativo solo puede avanzar; incremento atómico a 8 dígitos. |
| 2026-10-29 15:30 (-05:00) | Se define RN-FAC-18 (E3): soporte de series físicas de contingencia (`es_contingencia = true` en `numeracion_comprobantes`) con correlativo digitado por el cajero. |
| 2026-10-29 15:31 (-05:00) | Se define RN-FAC-19 (F1): Factura y Boleta se anulan mediante Nota de Crédito; Ticket interno no fiscal se anula cambiando su estado a `ANULADO` con motivo. |
| 2026-10-29 15:31 (-05:00) | Se define RN-FAC-20 (F2): Ticket interno solo se anula el mismo día de su emisión; Factura y Boleta se anulan con Nota de Crédito sin límite de días. |
| 2026-10-29 15:32 (-05:00) | Se define RN-FAC-21 (F3): ADMIN y SUPERVISOR anulan/emiten NC o ND directo; CAJERO requiere PIN de supervisor (`ANULACION_COMPROBANTE` o `GENERICO`). |
| 2026-10-29 15:33 (-05:00) | Se define RN-FAC-22 (F4, F5, F6): bloqueo de anulación de remesa si tiene Factura/Boleta vigente (anulación automática si es Ticket interno del día); anular comprobante no afecta la remesa; prohibido editar comprobante emitido. Bloque F cerrado. |
| 2026-10-29 15:34 (-05:00) | Se define RN-FAC-23 (G1): CAJERO requiere caja `ABIERTA` hoy en su sucursal (`id_caja` vinculado); ADMIN y SUPERVISOR pueden emitir/anular sin requerir caja abierta. |
| 2026-10-29 15:35 (-05:00) | Se define RN-FAC-24 (G3, G4): forma de pago siempre `CONTADO`; CAJERO consulta su sucursal activa y ADMIN/SUPERVISOR todas las sucursales de la empresa. Bloque G cerrado. |
| 2026-10-29 15:36 (-05:00) | Se define RN-FAC-25 (H1, H2): impresión/descarga en Ticket térmico 80 mm (`configuracion_ticket`) y A4 PDF, más opción de compartir por WhatsApp. |
| 2026-10-29 15:38 (-05:00) | Se define RN-FAC-26 (H3): Registro de Ventas detallado con filtros y exportación CSV/Excel en `/reportes/facturacion`. **Fase F0 completada (26 reglas definidas).** |

---

## 1. Objetivo y Alcance Definido (2026-10-29 15:38)

Emitir, consultar, reimprimir, anular y reportar comprobantes de pago (**Boleta de Venta, Factura, Nota de Crédito, Nota de Débito y Ticket / Nota de venta interna no fiscal**) exclusivamente sobre la **comisión de las remesas** (`remesas.comision`), de forma manual posterior desde `/facturacion/emitir`, bajo registro interno preparado para una futura integración con SUNAT vía OSE/PSE (Fase F7), con control atómico de correlativos por sucursal (incluyendo series físicas de contingencia), snapshot inmutable del cliente adquirente, cálculo exacto al céntimo (`RN-FIN-01`), inmutabilidad (`RN-AUD-01`) y aislamiento estricto multi-empresa (`RN-LOG-02`).

---

## 2. Diagnóstico del estado actual (2026-10-29 15:00)

### 2.1 Implementado
| Capa | Elemento | Estado |
| :--- | :--- | :--- |
| BD | `tipo_comprobante` (por empresa, `es_fiscal`, `genera_correlativo`) | Existe |
| BD | `numeracion_comprobantes` (serie por empresa + sucursal + tipo, `correlativo_actual`) | Existe |
| BD | `comprobantes` (montos gravado/exonerado/inafecto/IGV, `estado_sunat`, `hash_cpe`, `xml_url`, `cdr_url`, referencias a remesa/agente/movimiento de caja, referencia a comprobante para NC) | Tabla creada; sin SP de emisión |
| BD | `comprobantes_detalle` | Tabla creada; sin uso |
| SQL | [`crud_tickets_comprobantes.sql`](../../src/database/crud_tickets_comprobantes.sql): CRUD de tipos y series | Operativo |
| Front | [`ComprobantesAdmin.jsx`](../../src/views/admin/ComprobantesAdmin.jsx) + [`comprobantesService.js`](../../src/services/comprobantesService.js) | Operativo |
| Rutas | `/facturacion/emitir`, `/facturacion/historial`, `/reportes/facturacion` | Apuntan a `Blank` |

### 2.2 Brechas detectadas (pendientes de corregir en F1, previa aprobación)
1. Los enums `forma_pago_comprobante` y `estado_cpe_sunat` se usan en `comprobantes` pero no están declarados en `schema_remesas.sql`.
2. Aislamiento multi-empresa incompleto (RN-LOG-02): `sp_listar_tipos_comprobante` y `sp_guardar_tipo_comprobante` aceptan `p_id_empresa` externo; `sp_cambiar_estado_tipo_comprobante`, `sp_listar_numeracion_comprobantes`, `sp_guardar_numeracion_comprobante` y `sp_eliminar_numeracion_comprobante` no validan la empresa del token; `sp_obtener_tipos_comprobante` no exige token; `comprobantesService.js` consulta tablas directamente cuando no hay token.
3. `sp_guardar_numeracion_comprobante` permite fijar el correlativo a cualquier valor (incluso hacia atrás) y cambiar serie/sucursal con comprobantes ya emitidos.
4. No existe asignación atómica del correlativo para emisión concurrente.
5. `comprobantes_detalle` tiene `ON DELETE CASCADE` (contradice RN-AUD-01).
6. Faltan en `comprobantes`: `id_sucursal`, `id_caja`, datos de anulación (motivo, usuario, fecha) y copia (snapshot) de los datos del cliente al emitir.
7. `tipo_comprobante` no tiene código SUNAT (01, 03, 07, 08).
8. `MODULOS.md` enlaza rutas `d:/Proys/...`, distintas del workspace actual.
9. Sin verificar: si los tickets térmicos de remesas ya insertan filas en `comprobantes`.

---

## 3. Plan de trabajo aprobado (2026-10-29 15:00)

| Fase | Entregable | Estado |
| :--- | :--- | :--- |
| F0 | Definición de reglas de negocio (`RN-FAC-01` a `RN-FAC-26`) | **Completado (2026-10-29 15:38)** |
| F1 | Blindaje del catálogo existente (brechas 2.2 + `codigo_sunat` y `es_contingencia`) | Propuesta lista para aprobación |
| F2 | Modelo de datos y SPs de emisión/anulación | Pendiente |
| F3 | `facturacionService.js` | Pendiente |
| F4 | Vista `/facturacion/emitir` + impresión | Pendiente |
| F5 | Integración con Remesas (alcance reducido por RN-FAC-04) | Pendiente |
| F6 | Historial, anulación y Notas de Crédito | Pendiente |
| F7 | Integración SUNAT por medio de un proveedor OSE/PSE | Pendiente (postergada por RN-FAC-01) |
| F8 | Reportes de facturación | Pendiente |

---

## 4. Reglas de negocio

### 4.1 Definidas

#### RN-FAC-01: Validez de los comprobantes (A1) — 2026-10-29 15:02 (-05:00)
- En esta etapa el módulo emite comprobantes como **registro interno**; no se envían a SUNAT.
- El modelo de datos se prepara para una integración posterior con SUNAT **por medio de un proveedor de facturación electrónica (OSE/PSE)** en la Fase F7 (campos `estado_sunat`, `hash_cpe`, `xml_url`, `cdr_url` y código SUNAT del tipo de comprobante).
- No se usa firma digital propia ni envío directo a SUNAT.

#### RN-FAC-02: Objeto facturable (A2) — 2026-10-29 15:02 (-05:00)
- Lo único que se factura es la **comisión de la remesa** cobrada al remitente (`remesas.comision`).
- Quedan fuera del comprobante: el monto del giro (`remesas.monto`), los otros gastos (`remesas.otros_gastos`), las operaciones de agente bancario, las ventas libres y la facturación a bancos por corresponsalía.
- Consecuencia: las preguntas A3, D3 y G2 dejan de aplicar.

#### RN-FAC-03: Tipos de comprobante (A4) — 2026-10-29 15:04 (-05:00)
- El sistema emitirá cinco tipos de comprobante por la comisión de la remesa:
  1. **Boleta de Venta**: cliente con DNI, CE, pasaporte o sin documento.
  2. **Factura**: cliente con RUC.
  3. **Nota de Crédito**: anula o corrige una boleta o factura emitida.
  4. **Nota de Débito**.
  5. **Ticket / Nota de venta interna** (no fiscal).
- Las reglas de cuándo se usa cada tipo (montos, documento obligatorio, plazos, autorización) siguen pendientes en los bloques C y F.

#### RN-FAC-04: Momento de emisión (B1) — 2026-10-29 15:06 (-05:00)
- La remesa se registra **sin comprobante**. El registro de remesas (`sp_guardar_remesa`, `sp_registrar_remesa_fraccionada`) no cambia.
- El comprobante se emite **después y de forma manual** desde `/facturacion/emitir`, seleccionando la remesa de origen.
- Consecuencia en el plan: la Fase F5 ya no agrega emisión dentro de Recepción de Remesas; se limita, como mucho, a mostrar en la remesa si ya tiene comprobante (pendiente de confirmar).

#### RN-FAC-05: Plazo de emisión (B2) — 2026-10-29 15:07 (-05:00)
- El comprobante de una remesa se puede emitir **sin límite de tiempo** desde su registro.
- **Observación para F7 (no es regla):** al integrar SUNAT mediante OSE/PSE, SUNAT aplica plazos máximos de envío desde la fecha de emisión. Habrá que revisar entonces si la fecha de emisión es la del día en que se emite el comprobante (no la de la remesa).

#### RN-FAC-06: Un comprobante vigente por remesa (B3) — 2026-10-29 15:08 (-05:00)
- Una remesa puede tener **como máximo un comprobante vigente** (Boleta, Factura o Ticket interno).
- Para emitir otro, primero se debe anular el vigente (con **Nota de Crédito** si es Factura/Boleta, o pasando a estado `ANULADO` con motivo si es Ticket interno; ver `RN-FAC-19`).

#### RN-FAC-07: Un comprobante, una remesa (B4) — 2026-10-29 15:09 (-05:00)
- Cada comprobante (Boleta, Factura o Ticket interno) corresponde a **una sola remesa**; no se agrupan comisiones de varias remesas.
- Junto con RN-FAC-06, la relación es 1 a 1 entre la remesa y su comprobante vigente (el historial puede tener comprobantes anulados y Notas de Crédito asociadas).

#### RN-FAC-08: Adquirente del comprobante (C1) — 2026-10-29 15:10 (-05:00)
- Por defecto, el comprobante se emite a nombre del **remitente** de la remesa (`remesas.id_remitente`).
- El cajero puede cambiarlo por **otro cliente del padrón** (`clientes`), por ejemplo una empresa con RUC que paga la comisión.
- **Estado del cliente en la empresa (`empresa_cliente`, RN-NAT-02) — 2026-10-29 15:11 (-05:00):**
  - `BLOQUEADO`: el sistema **impide** la emisión (validación en frontend y en el SP).
  - `OBSERVADO`: el sistema **muestra una advertencia** y permite emitir.
  - `ACTIVO` o sin registro de admisión: se emite normalmente.

#### RN-FAC-09: Validación de RUC para Factura (C2) — 2026-10-29 15:14 (-05:00)
- Para emitir una **Factura**, el adquirente debe tener `tipo_documento = 'RUC'`.
- El RUC se valida localmente (en `utils/validaciones.js` y en el procedimiento almacenado):
  - Longitud exacta de **11 dígitos numéricos**.
  - Prefijo válido: `10`, `15`, `16`, `17` o `20`.
  - **Dígito verificador** válido según algoritmo módulo 11 de SUNAT.
- No se realiza consulta a servicios externos de RUC en línea.

#### RN-FAC-10: Cliente identificado obligatorio en todos los comprobantes (C3) — 2026-10-29 15:15 (-05:00)
- Todo comprobante (Factura, Boleta de Venta, Nota de Crédito, Nota de Débito y Ticket interno) exige un **cliente identificado del padrón** (`comprobantes.id_cliente NOT NULL`).
- No se permite emitir a "Clientes Varios" sin documento, independientemente del monto de la comisión.
- Para **Factura**, el cliente debe tener `tipo_documento = 'RUC'`; para **Boleta de Venta** o **Ticket interno**, puede tener `DNI`, `CE`, `PASAPORTE` o `RUC` (ej. RUC 10 de persona natural).

#### RN-FAC-11: Snapshot inmutable de datos del cliente (C4) — 2026-10-29 15:19 (-05:00)
- Al emitir el comprobante, se guarda en `comprobantes` una copia inmutable de los datos del adquirente en ese instante:
  - `cliente_tipo_documento` (`DNI`, `CE`, `PASAPORTE`, `RUC`)
  - `cliente_numero_documento`
  - `cliente_denominacion` (nombres + apellidos o razón social)
  - `cliente_direccion` (dirección fiscal/domicilio en ese momento)
- Si posteriormente se actualiza la ficha del cliente en `clientes` (`RN-NAT-02`), el comprobante emitido conserva intactos los datos con los que fue emitido (`RN-AUD-01`).

#### RN-FAC-12: Comisión con IGV incluido (D1) — 2026-10-29 15:20 (-05:00)
- El monto de la comisión de la remesa (`remesas.comision`) **ya incluye el IGV** (precio final cobrado al remitente).
- El `monto_total` del comprobante es exactamente igual a `remesas.comision` (salvo ajustes por Nota de Débito/Crédito), y a partir de ese total se desglosan la base imponible y el IGV cuando la operación sea gravada.
- **Caso límite confirmado (2026-10-29 15:25):** si `remesas.comision <= 0`, se **impide** emitir comprobante.

#### RN-FAC-13: Afectación del IGV configurable por empresa (D2) — 2026-10-29 15:21 (-05:00)
- La afectación tributaria de la comisión se configura **a nivel de empresa** (`empresas`):
  - Por defecto: **Gravada** (`tipo_afectacion_igv = '10'`).
  - Alternativas según régimen o zona geográfica (ej. Ley de la Amazonía): **Exonerada** (`'20'`) o **Inafecta** (`'30'`).
- En comprobantes **fiscales** (`es_fiscal = true`: Factura, Boleta, Nota de Crédito, Nota de Débito) se aplica la afectación configurada en la empresa.
- En el **Ticket / Nota de venta interna** (`es_fiscal = false`) no se desglosa IGV (`total_igv = 0.00`, `monto_inafecto = monto_total`).

#### RN-FAC-14: Tasa de IGV parametrizable y cuadre al céntimo (D4, D5) — 2026-10-29 15:23 (-05:00)
- Cada empresa configura su tasa de IGV (`porcentaje_igv numeric(5,2) NOT NULL DEFAULT 18.00` en `empresas`), y el valor vigente al emitir queda guardado en `comprobantes.porcentaje_igv`.
- Cuando la operación es **Gravada** (`'10'`), el desglose se calcula en centavos / 2 decimales exactos (`RN-FIN-01`):
  - `monto_gravado = ROUND(monto_total / (1 + porcentaje_igv / 100), 2)`
  - `total_igv = monto_total - monto_gravado`
- Esto garantiza que `monto_gravado + total_igv = monto_total` siempre cuadre sin diferencia de céntimos.
- En el detalle (`comprobantes_detalle`, cantidad = 1): `precio_unitario = monto_total`, `valor_unitario = monto_gravado` (o `monto_total` si es exonerado/inafecto), `subtotal = monto_gravado` y `monto_igv = total_igv`.

#### RN-FAC-15: Moneda del comprobante, tipo de cambio en USD y comisión mínima (D6) — 2026-10-29 15:25 (-05:00)
- El comprobante se emite siempre en la **moneda de origen de la remesa** (`comprobantes.moneda = remesas.moneda`, `'PEN'` o `'USD'`).
- Si `remesas.moneda = 'USD'`, es **obligatorio** registrar un `tipo_cambio > 0` (`numeric(10,4)`, `RN-FIN-02`), prellenando en la interfaz `remesas.tipo_cambio` si estuviera registrado. Si la moneda es `'PEN'`, `tipo_cambio` se guarda como `NULL`.
- No se permite emitir comprobante sobre remesas con `comision <= 0.00` (ni sobre remesas en estado `ANULADA`).

#### RN-FAC-16: Series por sucursal y pertenencia de la remesa (E1) — 2026-10-29 15:27 (-05:00)
- Las series se administran en `numeracion_comprobantes` por `(id_empresa, id_sucursal, id_tipo_comprobante, serie)`.
- El comprobante se emite siempre con una serie perteneciente a la **sucursal de origen de la remesa** (`comprobantes.id_sucursal = remesas.id_sucursal_origen`).
- Un `CAJERO` solo puede facturar remesas cuyo `id_sucursal_origen` coincida con su sucursal activa de sesión; `ADMIN` y `SUPERVISOR` pueden seleccionar la sucursal de origen dentro de su empresa.

#### RN-FAC-17: Administración de series y control atómico del correlativo (E2) — 2026-10-29 15:28 (-05:00)
- Solo el rol `ADMIN` de la empresa activa puede crear, editar o cambiar el estado de tipos de comprobante y series en `/comprobantes`.
- Si una serie ya cuenta con al menos un comprobante emitido en `comprobantes`:
  - Se prohíbe modificar `serie`, `id_sucursal` o `id_tipo_comprobante`, así como eliminar la serie.
  - `correlativo_actual` solo puede actualizarse a un valor **mayor o igual** al último correlativo emitido (nunca retroceder).
- Al emitir un comprobante, el correlativo se incrementa de forma atómica con bloqueo de fila (`SELECT ... FOR UPDATE` sobre `numeracion_comprobantes`) y se formatea a 8 dígitos con ceros a la izquierda (`LPAD(nuevo_correlativo::text, 8, '0')`, ej. `'00000001'`).

#### RN-FAC-18: Series físicas de contingencia (E3) — 2026-10-29 15:30 (-05:00)
- `numeracion_comprobantes` distingue entre series automáticas del sistema (`es_contingencia = false`, ej. `F001`, `B001`, `T001`) y **series físicas de contingencia** (`es_contingencia = true`, ej. serie numérica `0001`).
- Cuando el cajero selecciona una serie con `es_contingencia = true`:
  - El sistema habilita y exige digitar manualmente el **número correlativo** del talonario físico (1 a 8 dígitos numéricos, que se normaliza a 8 dígitos con ceros a la izquierda).
  - Se valida unicidad estricta de `(id_empresa, id_tipo_comprobante, serie, correlativo)` en `comprobantes`.
  - Se actualiza `correlativo_actual = GREATEST(correlativo_actual, correlativo_ingresado)` como referencia del talonario.

#### RN-FAC-19: Mecanismo de anulación por tipo de comprobante (F1) — 2026-10-29 15:31 (-05:00)
- **Factura y Boleta de Venta (`es_fiscal = true`):** se anulan únicamente emitiendo una **Nota de Crédito** referenciada (`id_comprobante_referencia = id_comprobante_original`, con motivo obligatorio). Al emitirse la Nota de Crédito por anulación, el comprobante original cambia su estado interno a `ANULADO`, liberando a la remesa para que pueda emitirse un nuevo comprobante si corresponde.
- **Ticket / Nota de venta interna (`es_fiscal = false`):** se anula de forma directa cambiando su estado a `ANULADO` y registrando obligatoriamente `motivo_anulacion`, `anulado_por` y `fecha_anulacion` (`RN-AUD-01`, `RN-AUD-02`).

#### RN-FAC-20: Plazos para anular o emitir Nota de Crédito (F2) — 2026-10-29 15:31 (-05:00)
- **Ticket / Nota de venta interna:** solo puede anularse **el mismo día de su emisión** (`fecha_emision = CURRENT_DATE`).
- **Factura y Boleta de Venta:** pueden anularse mediante la emisión de una **Nota de Crédito sin límite de días** desde su emisión.

#### RN-FAC-21: Autorización y PIN de supervisor para anulación / NC / ND (F3) — 2026-10-29 15:32 (-05:00)
- Los roles `ADMIN` y `SUPERVISOR` pueden anular un Ticket interno o emitir una Nota de Crédito / Nota de Débito directamente (registrando siempre el motivo obligatorio).
- El rol `CAJERO` requiere ingresar y consumir un **PIN de supervisor** válido con acción `'ANULACION_COMPROBANTE'` o `'GENERICO'` (`RN-PIN-02`, `fn_validar_y_consumir_pin`). Se incorporará `'ANULACION_COMPROBANTE'` al catálogo de acciones de `codigos_autorizacion`.

#### RN-FAC-22: Relación con anulación de remesas e inmutabilidad del comprobante (F4, F5, F6) — 2026-10-29 15:33 (-05:00)
- **Anulación de remesa con comprobante vigente (F4):**
  - Si la remesa tiene una **Factura o Boleta** vigente (`estado = 'EMITIDO'`), `sp_anular_remesa` **bloquea** la anulación e indica que primero debe emitirse la Nota de Crédito correspondiente.
  - Si la remesa tiene un **Ticket interno** vigente emitido el mismo día, `sp_anular_remesa` lo pasa automáticamente a `ANULADO` con el mismo motivo de anulación de la remesa.
- **Independencia al anular comprobante (F5):** anular un Ticket interno o emitir una Nota de Crédito sobre una Boleta/Factura **nunca anula ni altera el estado de la remesa** (permite corregir datos de facturación o cambiar de Boleta a Factura manteniendo el giro activo).
- **Inmutabilidad estricta (F6):** un comprobante emitido **jamás puede editarse** (`RN-AUD-01`); cualquier rectificación exige su anulación (o Nota de Crédito/Débito) y una nueva emisión.

#### RN-FAC-23: Control de caja abierta por rol (G1) — 2026-10-29 15:34 (-05:00)
- Para el rol `CAJERO`, emitir o anular comprobantes exige tener una caja `ABIERTA` del día actual en su sucursal activa (`id_caja` queda registrado en `comprobantes`). Si su caja está cerrada o sin abrir, `/facturacion/emitir` se muestra en modo solo lectura con banner informativo.
- Los roles `ADMIN` y `SUPERVISOR` pueden emitir o anular comprobantes sin requerir caja abierta (`id_caja = NULL` si no tienen turno de caja activo), permitiendo la facturación administrativa de remesas de días anteriores (`RN-FAC-05`).
- En ningún caso la emisión o anulación de un comprobante genera movimientos en `movimientos_caja`, porque la comisión ya fue recaudada e integrada a la caja al registrarse la remesa (`RN-CAJ-07`).

#### RN-FAC-24: Forma de pago y visibilidad por rol (G3, G4) — 2026-10-29 15:35 (-05:00)
- **Forma de pago (G3):** todo comprobante se registra con `forma_pago = 'CONTADO'`, dado que la comisión de la remesa se cobra íntegramente al momento del envío. No se manejan cuotas ni ventas al crédito.
- **Permisos y visibilidad por rol (G4):**
  - **Emisión (`/facturacion/emitir`):** habilitada para `CAJERO`, `SUPERVISOR` y `ADMIN` (sujeto a `RN-FAC-16` y `RN-FAC-23`).
  - **Anulación / Nota de Crédito / Nota de Débito:** `ADMIN` y `SUPERVISOR` directamente; `CAJERO` con PIN de supervisor (`RN-FAC-21`).
  - **Historial (`/facturacion/historial`):** `CAJERO` visualiza únicamente los comprobantes de su sucursal activa; `ADMIN` y `SUPERVISOR` pueden filtrar y consultar todas las sucursales de la empresa activa.
  - **Reimpresión:** permitida en cualquier momento para todos los roles dentro de su alcance de sucursal, incluso con caja cerrada (`RN-CAJ-09`).

#### RN-FAC-25: Formatos de impresión y entrega digital (H1, H2) — 2026-10-29 15:36 (-05:00)
- Al emitir o consultar un comprobante, el sistema ofrece dos formatos de visualización/impresión/descarga:
  1. **Ticket térmico 80 mm**, reutilizando la plantilla configurada en `configuracion_ticket` para la empresa, sucursal y `id_tipo_comprobante`, e incluyendo representación QR estándar en comprobantes fiscales (`RUC|TIPO|SERIE|CORRELATIVO|IGV|TOTAL|FECHA|TIPO_DOC|NRO_DOC|`).
  2. **Formato A4 PDF** para clientes corporativos o archivo contable.
- Se incluye acción rápida para **compartir por WhatsApp** (`wa.me`) al teléfono del cliente (o número ingresado) con el resumen de los datos del comprobante.

#### RN-FAC-26: Reporte de Registro de Ventas (H3) — 2026-10-29 15:38 (-05:00)
- La vista `/reportes/facturacion` (Fase F8) implementa el **Registro de Ventas detallado**, filtrable por rango de fechas de emisión, sucursal (según rol `RN-FAC-24`), tipo de comprobante, serie, moneda (`PEN` / `USD`) y estado (`EMITIDO` / `ANULADO`), con totalizadores por moneda y exportación a CSV/Excel.

### 4.2 Estado del banco de preguntas (F0)
- **A. Alcance:** ~~A1~~ (RN-FAC-01) · ~~A2~~ (RN-FAC-02) · ~~A3~~ (no aplica) · ~~A4~~ (RN-FAC-03). **Bloque cerrado.**
- **B. Disparadores:** ~~B1~~ (RN-FAC-04) · ~~B2~~ (RN-FAC-05) · ~~B3~~ (RN-FAC-06) · ~~B4~~ (RN-FAC-07). **Bloque cerrado.**
- **C. Cliente:** ~~C1~~ (RN-FAC-08) · ~~C2~~ (RN-FAC-09) · ~~C3~~ (RN-FAC-10) · ~~C4~~ (RN-FAC-11). **Bloque cerrado.**
- **D. Impuestos:** ~~D1~~ (RN-FAC-12) · ~~D2~~ (RN-FAC-13) · ~~D3~~ (no aplica) · ~~D4~~ y ~~D5~~ (RN-FAC-14) · ~~D6~~ (RN-FAC-15). **Bloque cerrado.**
- **E. Numeración:** ~~E1~~ (RN-FAC-16) · ~~E2~~ (RN-FAC-17) · ~~E3~~ (RN-FAC-18). **Bloque cerrado.**
- **F. Anulación:** ~~F1~~ (RN-FAC-19) · ~~F2~~ (RN-FAC-20) · ~~F3~~ (RN-FAC-21) · ~~F4~~, ~~F5~~ y ~~F6~~ (RN-FAC-22). **Bloque cerrado.**
- **G. Caja y permisos:** ~~G1~~ (RN-FAC-23) · ~~G2~~ (no aplica) · ~~G3~~ y ~~G4~~ (RN-FAC-24). **Bloque cerrado.**
- **H. Impresión y reportes:** ~~H1~~ y ~~H2~~ (RN-FAC-25) · ~~H3~~ (RN-FAC-26). **Bloque cerrado.**

---

## 5. Propuesta Técnica Lista para Implementar — Fase F1 (2026-10-29 15:51)

1. **Base de Datos (`src/database/schema_remesas.sql` y `src/database/crud_tickets_comprobantes.sql`):**
   - `tipo_comprobante.codigo_sunat varchar(2) NOT NULL DEFAULT '00'` (`'01'` Factura, `'03'` Boleta, `'07'` Nota de Crédito, `'08'` Nota de Débito, `'00'` Ticket interno).
   - `numeracion_comprobantes.es_contingencia boolean NOT NULL DEFAULT false` y `activo boolean NOT NULL DEFAULT true`.
   - Cambiar FK `comprobantes_detalle_id_comprobante_fkey` de `ON DELETE CASCADE` a `ON DELETE RESTRICT` (`RN-AUD-01`).
   - Blindar `sp_listar_tipos_comprobante`, `sp_guardar_tipo_comprobante`, `sp_cambiar_estado_tipo_comprobante`, `sp_listar_numeracion_comprobantes`, `sp_guardar_numeracion_comprobante` y `sp_eliminar_numeracion_comprobante` por empresa del token (`RN-LOG-02`), exigir `rol = 'ADMIN'` (`RN-FAC-17`) y bloquear edición de serie/sucursal o retroceso de `correlativo_actual` cuando existan comprobantes emitidos.
2. **Servicio Frontend (`src/services/comprobantesService.js`):**
   - Eliminar consultas directas sin `token` y enviar `codigo_sunat`, `es_contingencia` y `activo`.
3. **Vista (`src/views/admin/ComprobantesAdmin.jsx`):**
   - Eliminar `rol === 'SUPERADMIN'`, restringir creación/edición/eliminación a `rol === 'ADMIN'`, añadir selector de código SUNAT y switch de contingencia, bloquear campos si `total_emitidos > 0` y corregir clases fijas `bg-light text-dark` para Modo Oscuro.

---

## 6. Pruebas
_Ninguna ejecutada aún (fase F0 de análisis completada; pendiente iniciar implementación de F1)._
