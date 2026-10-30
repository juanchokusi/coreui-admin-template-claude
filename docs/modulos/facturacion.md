# Módulo de Facturación (MOD-16)

**Estado:** Módulo Completado (Fases F0, F1, F2, F3, F4, F5, F6 y F8) (2026-10-30 12:05) — *Fase F7 postergada según RN-FAC-01*
**Creado:** 2026-10-29 15:00 (-05:00)
**Última actualización:** 2026-10-30 12:05 (-05:00)

> Este documento registra de forma incremental las reglas de negocio aprobadas (`RN-FAC-01` a `RN-FAC-26`), el diagnóstico técnico, el avance por fases y el **cierre documental completo** del módulo de Comprobantes y Facturación.
>
> **Punto de Reanudación / Estado Actual:**
>
> - **Completado (100% del alcance activo):** Fase F0 (26 reglas `RN-FAC-01` a `RN-FAC-26` cerradas), **Fase F1 (Blindaje del Catálogo de Tipos y Series)**, **Fase F2 (Modelo de Datos Transaccional y Procedimientos Almacenados de Emisión/Anulación)**, **Fase F3 (Validadores RUC/IGV en `validaciones.js` y `facturacionService.js`)**, **Fase F4 (Vista de Emisión `/facturacion/emitir`, Formatos PDF 80 mm / A4 y WhatsApp)**, **Fase F5 (Integración con el Módulo de Remesas en `crud_remesas.sql` y `TablaRemesasDia.jsx`)**, **Fase F6 (Historial de Facturación, Anulación y Notas de Crédito/Débito `/facturacion/historial`)** y **Fase F8 (Reporte de Registro de Ventas e Ingresos `/reportes/facturacion`, exportación CSV/Excel con BOM UTF-8 y totales netos contables `RN-FAC-26`)**. *(Fase F7 de integración OSE/PSE postergada según `RN-FAC-01`)*.
> - **Pendiente de verificar en Supabase:** Ejecutar los bloques SQL de las Fases F1, F2 y F5 en el SQL Editor de Supabase cuando se despliegue en la base de datos de producción/pruebas.
> - **Compilación Frontend:** Verificada con `npm run build` (Vite 8.2.2, `Exit code: 0`, 4024 módulos).

---

## Historial de actualizaciones

| Fecha y hora              | Cambio                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| :------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-10-29 15:00 (-05:00) | Se crea el documento con el diagnóstico inicial, el plan por fases aprobado y las preguntas pendientes de la Fase F0.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-10-29 15:02 (-05:00) | Se define RN-FAC-01 (A1): registro interno ahora, preparado para OSE/PSE en F7.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-10-29 15:03 (-05:00) | Se define RN-FAC-02 (A2): solo se factura la comisión de la remesa. A3, D3 y G2 dejan de aplicar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-10-29 15:04 (-05:00) | Se define RN-FAC-03 (A4): Boleta, Factura, Nota de Crédito, Nota de Débito y Ticket interno. Bloque A cerrado.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-10-29 15:06 (-05:00) | Se define RN-FAC-04 (B1): emisión manual posterior desde `/facturacion/emitir`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-10-29 15:07 (-05:00) | Se define RN-FAC-05 (B2): emisión sin límite de tiempo.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-10-29 15:08 (-05:00) | Se define RN-FAC-06 (B3): máximo un comprobante vigente por remesa; se reemplaza previa Nota de Crédito.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-10-29 15:09 (-05:00) | Se define RN-FAC-07 (B4): un comprobante por remesa, sin agrupación. Bloque B cerrado.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-10-29 15:10 (-05:00) | Se define RN-FAC-08 (C1): adquirente por defecto el remitente, modificable a otro cliente del padrón.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-10-29 15:11 (-05:00) | RN-FAC-08: se agrega bloqueo para clientes `BLOQUEADO` y advertencia para `OBSERVADO`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-10-29 15:14 (-05:00) | Se define RN-FAC-09 (C2): validación local de RUC (11 dígitos, prefijos 10/15/16/17/20 y dígito verificador módulo 11), sin servicio externo.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-10-29 15:15 (-05:00) | Se define RN-FAC-10 (C3): todo comprobante exige un cliente identificado del padrón (`id_cliente NOT NULL`); no existe "Clientes Varios" sin documento.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-10-29 15:19 (-05:00) | Se define RN-FAC-11 (C4): snapshot inmutable de datos del cliente en `comprobantes`. Bloque C cerrado.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-10-29 15:20 (-05:00) | Se define RN-FAC-12 (D1): `remesas.comision` ya incluye IGV (es el `monto_total` del comprobante).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-10-29 15:21 (-05:00) | Se define RN-FAC-13 (D2): afectación del IGV configurable por empresa (por defecto Gravada 18%, opción Exonerada o Inafecta); sin desglose de IGV en Ticket interno.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-10-29 15:23 (-05:00) | Se define RN-FAC-14 (D4 y D5): tasa de IGV parametrizable por empresa (por defecto 18.00%) y cálculo `base = ROUND(total / (1 + tasa/100), 2)`, `igv = total - base`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-10-29 15:25 (-05:00) | Se define RN-FAC-15 (D6): moneda igual a `remesas.moneda`, `tipo_cambio` obligatorio en USD y bloqueo si `comision <= 0`. Bloque D cerrado.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-10-29 15:27 (-05:00) | Se define RN-FAC-16 (E1): series por `(id_empresa, id_sucursal, id_tipo_comprobante)`; se factura con la serie de la sucursal de origen de la remesa (CAJERO: su sucursal activa; ADMIN/SUPERVISOR: puede elegir sucursal origen).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-10-29 15:28 (-05:00) | Se define RN-FAC-17 (E2): solo ADMIN administra tipos y series; con comprobantes emitidos se bloquea editar serie/sucursal y el correlativo solo puede avanzar; incremento atómico a 8 dígitos.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-10-29 15:30 (-05:00) | Se define RN-FAC-18 (E3): soporte de series físicas de contingencia (`es_contingencia = true` en `numeracion_comprobantes`) con correlativo digitado por el cajero.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-10-29 15:31 (-05:00) | Se define RN-FAC-19 (F1): Factura y Boleta se anulan mediante Nota de Crédito; Ticket interno no fiscal se anula cambiando su estado a `ANULADO` con motivo.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-10-29 15:31 (-05:00) | Se define RN-FAC-20 (F2): Ticket interno solo se anula el mismo día de su emisión; Factura y Boleta se anulan con Nota de Crédito sin límite de días.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-10-29 15:32 (-05:00) | Se define RN-FAC-21 (F3): ADMIN y SUPERVISOR anulan/emiten NC o ND directo; CAJERO requiere PIN de supervisor (`ANULACION_COMPROBANTE` o `GENERICO`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-10-29 15:33 (-05:00) | Se define RN-FAC-22 (F4, F5, F6): bloqueo de anulación de remesa si tiene Factura/Boleta vigente (anulación automática si es Ticket interno del día); anular comprobante no afecta la remesa; prohibido editar comprobante emitido. Bloque F cerrado.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-10-29 15:34 (-05:00) | Se define RN-FAC-23 (G1): CAJERO requiere caja `ABIERTA` hoy en su sucursal (`id_caja` vinculado); ADMIN y SUPERVISOR pueden emitir/anular sin requerir caja abierta.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-10-29 15:35 (-05:00) | Se define RN-FAC-24 (G3, G4): forma de pago siempre `CONTADO`; CAJERO consulta su sucursal activa y ADMIN/SUPERVISOR todas las sucursales de la empresa. Bloque G cerrado.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-10-29 15:36 (-05:00) | Se define RN-FAC-25 (H1, H2): impresión/descarga en Ticket térmico 80 mm (`configuracion_ticket`) y A4 PDF, más opción de compartir por WhatsApp.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-10-29 15:38 (-05:00) | Se define RN-FAC-26 (H3): Registro de Ventas detallado con filtros y exportación CSV/Excel en `/reportes/facturacion`. **Fase F0 completada (26 reglas definidas).**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-10-30 09:23 (-05:00) | **Fase F1 implementada:** `codigo_sunat` en `tipo_comprobante`, `es_contingencia` y `activo` en `numeracion_comprobantes`, `ON DELETE RESTRICT` en `comprobantes_detalle`, blindaje multi-empresa y de rol `ADMIN` en 7 SPs de [`crud_tickets_comprobantes.sql`](../../src/database/crud_tickets_comprobantes.sql), eliminación de consultas sin token en [`comprobantesService.js`](../../src/services/comprobantesService.js) y actualización de [`ComprobantesAdmin.jsx`](../../src/views/admin/ComprobantesAdmin.jsx) (retiro de `SUPERADMIN`, modo oscuro, bloqueo con emitidos). Compilación verificada (`npm run build` exitoso).                                                                                                                                                                                                                              |
| 2026-10-30 09:51 (-05:00) | **Fase F2 implementada:** Parámetros tributarios en `empresas` (`tipo_afectacion_igv`, `porcentaje_igv`), enums `forma_pago_comprobante` y `estado_cpe_sunat`, extensión de `comprobantes` (sucursal, caja, snapshot de cliente, auditoría de anulación e índice único parcial `idx_comprobantes_remesa_vigente_unico`), acción `'ANULACION_COMPROBANTE'` en `sp_generar_codigo_autorizacion`, y 9 funciones/SPs en [`crud_tickets_comprobantes.sql`](../../src/database/crud_tickets_comprobantes.sql) (`fn_validar_ruc_modulo11`, `sp_obtener_configuracion_tributaria_empresa`, `sp_guardar_configuracion_tributaria_empresa`, `sp_obtener_contexto_emision_comprobante`, `sp_listar_remesas_facturables`, `sp_emitir_comprobante`, `sp_emitir_nota_credito_debito`, `sp_anular_comprobante_interno`, `sp_listar_comprobantes`, `sp_obtener_comprobante_detalle`). |
| 2026-10-30 10:23 (-05:00) | **Fase F3 implementada:** Funciones `validarRucModulo11`, `aCentavosEnteros`, `deCentavosAMonto`, `calcularDesgloseTributario`, `formatMoneyDivisa` y `construirCadenaQrSunat` en [`src/utils/validaciones.js`](../../src/utils/validaciones.js), y creación de [`src/services/facturacionService.js`](../../src/services/facturacionService.js) con los 9 métodos RPC desacoplados. Pruebas unitarias en Node y `npm run build` exitosos. |
| 2026-10-30 10:36 (-05:00) | **Fase F4 implementada:** Creación de [`ComprobantePDF.jsx`](../../src/views/facturacion/ComprobantePDF.jsx) (Ticket térmico 80 mm + PDF A4 corporativo con QR fiscal e importe en letras), [`ModalImprimirComprobante.jsx`](../../src/views/facturacion/ModalImprimirComprobante.jsx) (visor con pestañas 80 mm / A4, descarga PDF y envío directo por WhatsApp `wa.me`), [`EmitirComprobante.jsx`](../../src/views/facturacion/EmitirComprobante.jsx) (bandeja de remesas facturables, preselección por `?id_remesa=`, buscador de cliente adquirente con validación `BLOQUEADO`/`OBSERVADO` y RUC Módulo 11, soporte de contingencia y multimoneda USD) y conexión de ruta `/facturacion/emitir` en [`src/routes.js`](../../src/routes.js). Compilación verificada (`npm run build` exitoso). |
| 2026-10-30 11:36 (-05:00) | **Fase F5 implementada:** Actualización de `sp_anular_remesa`, `sp_listar_remesas_dia` y `sp_listar_remesas_filtros` en [`src/database/crud_remesas.sql`](../../src/database/crud_remesas.sql) (bloqueo de anulación de remesa con Factura/Boleta vigente y anulación automática de Ticket Interno del día, `RN-FAC-22`) y actualización de [`TablaRemesasDia.jsx`](../../src/views/remesas/componentes/TablaRemesasDia.jsx) (columna `Estado / CPE`, acción directa de emisión `/facturacion/emitir?id_remesa=`, apertura de `ModalImprimirComprobante` y alerta preventiva en modal de anulación). Compilación verificada (`npm run build` exitoso). |
| 2026-10-30 11:51 (-05:00) | **Fase F6 implementada:** Creación de [`HistorialFacturacion.jsx`](../../src/views/facturacion/HistorialFacturacion.jsx) (filtros por fecha, sucursal según rol `RN-FAC-24`, tipo, serie, moneda, estado y texto libre; tarjetas de resumen monetario `PEN`/`USD`; modal de emisión de Nota de Crédito `07` / Débito `08` con soporte de contingencia `RN-FAC-18` y PIN de supervisor para `CAJERO` `RN-FAC-21`; modal de anulación de Ticket Interno `00` del día `RN-FAC-20`; y reimpresión/WhatsApp con `ModalImprimirComprobante`) y conexión de ruta `/facturacion/historial` en [`src/routes.js`](../../src/routes.js). Compilación verificada (`npm run build` exitoso). |
| 2026-10-30 12:05 (-05:00) | **Fase F8 implementada:** Creación de [`ReporteFacturacion.jsx`](../../src/views/reportes/ReporteFacturacion.jsx) (filtros contables avanzados por periodo rápido, fecha, sucursal, alcance tributario, tipo, serie, moneda y estado; tarjetas de totales netos contables `PEN` y `USD` en centavos enteros con resta de Notas de Crédito `07` `RN-FIN-01`; tabla de Registro de Ventas con `DataTableGenerico` y fila expandible; exportación estructurada CSV/Excel con cabeceras SUNAT, montos contables con signo, resumen al pie y BOM UTF-8 `\uFEFF` `RN-FAC-26`) y conexión de ruta `/reportes/facturacion` en [`src/routes.js`](../../src/routes.js). Compilación verificada (`npm run build` exitoso). |

---

## 1. Objetivo y Alcance Definido (2026-10-29 15:38)

Emitir, consultar, reimprimir, anular y reportar comprobantes de pago (**Boleta de Venta, Factura, Nota de Crédito, Nota de Débito y Ticket / Nota de venta interna no fiscal**) exclusivamente sobre la **comisión de las remesas** (`remesas.comision`), de forma manual posterior desde `/facturacion/emitir`, bajo registro interno preparado para una futura integración con SUNAT vía OSE/PSE (Fase F7), con control atómico de correlativos por sucursal (incluyendo series físicas de contingencia), snapshot inmutable del cliente adquirente, cálculo exacto al céntimo (`RN-FIN-01`), inmutabilidad (`RN-AUD-01`) y aislamiento estricto multi-empresa (`RN-LOG-02`).

---

## 2. Diagnóstico del estado actual (2026-10-29 15:00)

### 2.1 Implementado

| Capa  | Elemento                                                                                                                                                                                   | Estado                          |
| :---- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------ |
| BD    | `tipo_comprobante` (por empresa, `es_fiscal`, `genera_correlativo`)                                                                                                                        | Existe                          |
| BD    | `numeracion_comprobantes` (serie por empresa + sucursal + tipo, `correlativo_actual`)                                                                                                      | Existe                          |
| BD    | `comprobantes` (montos gravado/exonerado/inafecto/IGV, `estado_sunat`, `hash_cpe`, `xml_url`, `cdr_url`, referencias a remesa/agente/movimiento de caja, referencia a comprobante para NC) | Tabla creada; sin SP de emisión |
| BD    | `comprobantes_detalle`                                                                                                                                                                     | Tabla creada; sin uso           |
| SQL   | [`crud_tickets_comprobantes.sql`](../../src/database/crud_tickets_comprobantes.sql): CRUD de tipos y series                                                                                | Operativo                       |
| Front | [`ComprobantesAdmin.jsx`](../../src/views/admin/ComprobantesAdmin.jsx) + [`comprobantesService.js`](../../src/services/comprobantesService.js)                                             | Operativo                       |
| Rutas | `/facturacion/emitir`, `/facturacion/historial`, `/reportes/facturacion`                                                                                                                   | Apuntan a `Blank`               |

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

| Fase | Entregable                                                                         | Estado                                                                   |
| :--- | :--------------------------------------------------------------------------------- | :----------------------------------------------------------------------- |
| F0   | Definición de reglas de negocio (`RN-FAC-01` a `RN-FAC-26`)                        | **Completado (2026-10-29 15:38)**                                        |
| F1   | Blindaje del catálogo existente (brechas 2.2 + `codigo_sunat` y `es_contingencia`) | **Implementado (2026-10-30 09:23)** — Pendiente ejecutar SQL en Supabase |
| F2   | Modelo de datos y SPs de emisión/anulación                                         | **Implementado (2026-10-30 09:51)** — Pendiente ejecutar SQL en Supabase |
| F3   | `facturacionService.js` + validadores RUC/IGV                                      | **Implementado (2026-10-30 10:23)**                                      |
| F4   | Vista `/facturacion/emitir` + impresión                                            | Propuesta lista para aprobación                                          |
| F5   | Integración con Remesas (alcance reducido por RN-FAC-04)                           | Pendiente                                                                |
| F6   | Historial, anulación y Notas de Crédito                                            | Pendiente                                                                |
| F7   | Integración SUNAT por medio de un proveedor OSE/PSE                                | Pendiente (postergada por RN-FAC-01)                                     |
| F8   | Reportes de facturación                                                            | Pendiente                                                                |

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

## 5. Fase F1 Implementada — Blindaje del Catálogo de Tipos y Series (2026-10-30 09:23)

1. **Base de Datos ([`src/database/schema_remesas.sql`](../../src/database/schema_remesas.sql) y [`src/database/crud_tickets_comprobantes.sql`](../../src/database/crud_tickets_comprobantes.sql)):**
   - `tipo_comprobante.codigo_sunat varchar(2) NOT NULL DEFAULT '00'` (`'01'` Factura, `'03'` Boleta, `'07'` Nota de Crédito, `'08'` Nota de Débito, `'00'` Ticket interno) con mapeo automático para registros existentes.
   - `numeracion_comprobantes.es_contingencia boolean NOT NULL DEFAULT false` (`RN-FAC-18`) y `activo boolean NOT NULL DEFAULT true`.
   - FK `comprobantes_detalle_id_comprobante_fkey` cambiada de `ON DELETE CASCADE` a `ON DELETE RESTRICT` (`RN-AUD-01`).
   - Blindaje en `sp_obtener_tipos_comprobante`, `sp_listar_tipos_comprobante`, `sp_guardar_tipo_comprobante`, `sp_cambiar_estado_tipo_comprobante`, `sp_listar_numeracion_comprobantes`, `sp_guardar_numeracion_comprobante` y `sp_eliminar_numeracion_comprobante` por empresa del token (`RN-LOG-02`), exigiendo `rol = 'ADMIN'` (`RN-FAC-17`) y bloqueando la edición de serie/sucursal/contingencia o el retroceso de `correlativo_actual` cuando existen comprobantes emitidos.
2. **Servicio Frontend ([`src/services/comprobantesService.js`](../../src/services/comprobantesService.js)):**
   - Eliminadas las consultas directas sin `token` a las tablas `tipo_comprobante` y `numeracion_comprobantes`.
   - Incorporados `p_codigo_sunat`, `p_es_contingencia` y `p_activo` con fallback de transición segura.
3. **Vista ([`src/views/admin/ComprobantesAdmin.jsx`](../../src/views/admin/ComprobantesAdmin.jsx)):**
   - Eliminado todo vestigio de `rol === 'SUPERADMIN'` y `companyService`.
   - Restringida la creación/edición/eliminación a `rol === 'ADMIN'` (`RN-FAC-17`), mostrando modo solo lectura para otros roles.
   - Añadido selector de código SUNAT (`01`, `03`, `07`, `08`, `00`), columna y switch de contingencia física (`es_contingencia`), columna de comprobantes emitidos (`total_emitidos`), bloqueo de campos cuando `total_emitidos > 0` y corrección de clases (`bg-body-tertiary text-body`) para compatibilidad con Modo Oscuro.

---

## 6. Fase F2 Implementada — Modelo de Datos Transaccional y SPs de Emisión/Anulación (2026-10-30 09:51)

1. **Ajustes DDL en [`src/database/schema_RH.sql`](../../src/database/schema_RH.sql), [`src/database/schema_remesas.sql`](../../src/database/schema_remesas.sql) y [`src/database/crud_tickets_comprobantes.sql`](../../src/database/crud_tickets_comprobantes.sql):**
   - En `empresas`: `tipo_afectacion_igv varchar(2) NOT NULL DEFAULT '10'` (`'10'` Gravado, `'20'` Exonerado, `'30'` Inafecto) y `porcentaje_igv numeric(5,2) NOT NULL DEFAULT 18.00` (`RN-FAC-12`, `RN-FAC-13`).
   - Declaración idempotente de `forma_pago_comprobante` (`'CONTADO'`, `'CREDITO'`) y `estado_cpe_sunat` (`'PENDIENTE'`, `'ACEPTADO'`, `'OBSERVADO'`, `'RECHAZADO'`, `'ANULADO'`, `'NO_APLICA'`).
   - En `comprobantes`: `id_sucursal`, `id_caja`, `porcentaje_igv`, snapshot inmutable del cliente (`cliente_tipo_documento`, `cliente_numero_documento`, `cliente_denominacion`, `cliente_direccion`) y auditoría de anulación (`motivo_anulacion`, `anulado_por`, `fecha_anulacion`).
   - Índice único parcial `idx_comprobantes_remesa_vigente_unico ON comprobantes(id_remesa) WHERE id_remesa IS NOT NULL AND id_comprobante_referencia IS NULL AND estado = 'EMITIDO'` (`RN-FAC-06`).
2. **Autorización por PIN ([`src/database/crud_mensajes_autorizaciones.sql`](../../src/database/crud_mensajes_autorizaciones.sql)):**
   - Habilitada la acción `'ANULACION_COMPROBANTE'` en `sp_generar_codigo_autorizacion` y en el constraint `codigos_autorizacion_accion_check` (`RN-FAC-21`).
3. **Funciones y Procedimientos Almacenados ([`src/database/crud_tickets_comprobantes.sql`](../../src/database/crud_tickets_comprobantes.sql)):**
   - `fn_validar_ruc_modulo11(p_ruc)`: validación local SUNAT (11 dígitos, prefijos `10/15/16/17/20` y dígito verificador Módulo 11, `RN-FAC-09`).
   - `sp_obtener_configuracion_tributaria_empresa` y `sp_guardar_configuracion_tributaria_empresa`: consulta y actualización por `ADMIN` de `tipo_afectacion_igv` y `porcentaje_igv` (`RN-FAC-13`, `RN-FAC-17`).
   - `sp_obtener_contexto_emision_comprobante`: retorna estado de caja abierta del turno (`RN-FAC-23`), configuración tributaria de la empresa, tipos de comprobante activos y series activas según sucursal/rol (`RN-FAC-16`).
   - `sp_listar_remesas_facturables`: lista remesas de la empresa con `comision > 0`, estado `<> 'ANULADA'` y sin comprobante base vigente (`RN-FAC-02`, `RN-FAC-06`, `RN-FAC-15`, `RN-FAC-16`).
   - `sp_emitir_comprobante`: motor atómico con bloqueo `FOR UPDATE` sobre `remesas` y `numeracion_comprobantes`, validación de caja abierta para `CAJERO` (`RN-FAC-23`), bloqueo de clientes `BLOQUEADO` (`RN-FAC-08`), validación de RUC módulo 11 para Factura `01` (`RN-FAC-09`), cálculo de IGV al céntimo exacto (`RN-FIN-01`, `RN-FAC-12` a `RN-FAC-14`), correlativo automático de 8 dígitos o manual en contingencia (`RN-FAC-18`), e inserción en `comprobantes` + `comprobantes_detalle` sin tocar `movimientos_caja`.
   - `sp_emitir_nota_credito_debito`: emite Nota de Crédito (`07`) o Nota de Débito (`08`) referenciada a una Factura/Boleta vigente, consume PIN de supervisor para `CAJERO` (`RN-FAC-21`), y al emitir NC (`07`) cambia el comprobante original a `estado = 'ANULADO'` liberando la remesa (`RN-FAC-19`, `RN-FAC-20`).
   - `sp_anular_comprobante_interno`: anula directamente un Ticket interno (`00`) únicamente el mismo día de su emisión (`fecha_emision = CURRENT_DATE`, `RN-FAC-20`), exigiendo motivo y PIN de supervisor para `CAJERO` (`RN-FAC-21`).
   - `sp_listar_comprobantes` y `sp_obtener_comprobante_detalle`: consultas con aislamiento multi-empresa (`RN-LOG-02`), alcance por rol (`RN-FAC-24`), resumen monetario por divisa (`PEN`/`USD`) y plantilla fusionada de `configuracion_ticket` (`RN-FAC-25`, `RN-FAC-26`).

---

## 7. Fase F3 Implementada — Capa de Servicios y Validadores Frontend (2026-10-30 10:23)

1. **Validadores y Cálculos Tributarios Exactos ([`src/utils/validaciones.js`](../../src/utils/validaciones.js)):**
   - `validarRucModulo11(ruc)`: validación síncrona con longitud exacta de 11 dígitos, prefijos `10/15/16/17/20` y algoritmo Módulo 11 (`RN-FAC-09`).
   - `aCentavosEnteros(monto)` y `deCentavosAMonto(centavos)`: coerción en centavos enteros para evitar desviaciones de coma flotante (`RN-FIN-01`).
   - `calcularDesgloseTributario(montoTotal, tipoAfectacion = '10', porcentajeIgv = 18.0, esFiscal = true)`: cálculo en centavos enteros garantizando que `montoGravado + montoExonerado + montoInafecto + totalIgv === montoTotal` (`RN-FAC-12` a `RN-FAC-14`).
   - `formatMoneyDivisa(val, moneda = 'PEN')`: formateador multimoneda (`S/` o `$`) a 2 decimales (`RN-FAC-15`).
   - `construirCadenaQrSunat(comprobante, empresa)`: cadena QR oficial SUNAT `RUC|TIPO|SERIE|CORRELATIVO|IGV|TOTAL|FECHA|TIPO_DOC|NRO_DOC|` (`RN-FAC-25`).
2. **Servicio Transaccional ([`src/services/facturacionService.js`](../../src/services/facturacionService.js)):**
   - Implementados los 9 métodos desacoplados: `obtenerContextoEmision`, `obtenerConfiguracionTributariaEmpresa`, `guardarConfiguracionTributariaEmpresa`, `listarRemesasFacturables`, `emitirComprobante`, `emitirNotaCreditoDebito`, `anularComprobanteInterno`, `listarComprobantes` y `obtenerComprobanteDetalle`.

---

## 8. Fase F4 Implementada — Vista de Emisión (`/facturacion/emitir`) y Formatos de Impresión (2026-10-30 10:36)

1. **Generador PDF Dual 80 mm y A4 ([`src/views/facturacion/ComprobantePDF.jsx`](../../src/views/facturacion/ComprobantePDF.jsx)):**
   - Renderiza tanto **Ticket Térmico 80 mm** (`formato = 'ticket80'`, reutilizando `TicketHeader` y `TicketFooter` de `TicketBase.jsx`) como **Formato A4 Corporativo** (`formato = 'a4'`), mostrando recuadro fiscal con RUC, tipo de CPE y `SERIE-CORRELATIVO`, datos inmutables del adquirente, tabla de ítems, importe en letras (`numeroALetras`), desglose tributario (Gravada / Exonerada / Inafecta / IGV / Total) y código QR fiscal en base64 (`RN-FAC-25`).
2. **Modal de Impresión y Entrega Digital ([`src/views/facturacion/ModalImprimirComprobante.jsx`](../../src/views/facturacion/ModalImprimirComprobante.jsx)):**
   - Consulta `facturacionService.obtenerComprobanteDetalle`, fusiona la plantilla de `configuracion_ticket`, genera la imagen QR oficial mediante `generarQrBase64`, permite alternar en vivo entre **Ticket 80 mm** y **Formato A4**, descargar el PDF nombrado como `SERIE-CORRELATIVO.pdf` y enviar el resumen estructurado por **WhatsApp (`wa.me`)** al teléfono del cliente (`RN-FAC-25`).
3. **Vista de Emisión Manual ([`src/views/facturacion/EmitirComprobante.jsx`](../../src/views/facturacion/EmitirComprobante.jsx)) y Enrutamiento ([`src/routes.js`](../../src/routes.js)):**
   - Control de caja abierta del día para `CAJERO` con modo solo lectura e indicador de turno activo (`RN-FAC-23`); selector de sucursal para `ADMIN`/`SUPERVISOR` (`RN-FAC-16`).
   - Bandeja de remesas facturables con soporte de preselección directa vía query param `?id_remesa=` (`RN-FAC-02`, `RN-FAC-04` a `RN-FAC-07`).
   - Selector de cliente adquirente (remitente por defecto o búsqueda en el padrón con `clientesService.buscarClienteCompleto`), alerta para `OBSERVADO`, bloqueo para `BLOQUEADO` (`RN-FAC-08`) y validación Módulo 11 de RUC para Factura (`RN-FAC-09`).
   - Selección de serie activa de la sucursal de origen de la remesa, soporte de correlativo manual en series de contingencia (`RN-FAC-18`), tipo de cambio para remesas en `USD` (`RN-FAC-15`), previsualización tributaria exacta y apertura inmediata de `ModalImprimirComprobante` tras emitir.

---

## 9. Fase F5 Implementada — Integración con el Módulo de Remesas (2026-10-30 11:36)

1. **Base de Datos ([`src/database/crud_remesas.sql`](../../src/database/crud_remesas.sql)):**
   - **`sp_anular_remesa` (`RN-FAC-22`):**
     - Consulta si la remesa cuenta con un comprobante base vigente (`id_remesa = p_id_remesa AND id_comprobante_referencia IS NULL AND estado = 'EMITIDO'`).
     - Si el comprobante vigente es **Factura (`01`) o Boleta de Venta (`03`)** (`codigo_sunat != '00'`), bloquea la anulación de la remesa devolviendo `exito: false` con mensaje indicando que primero debe emitirse la Nota de Crédito del comprobante `SERIE-CORRELATIVO`.
     - Si el comprobante vigente es un **Ticket / Nota de venta interna (`00`)** emitido hoy (`fecha_emision = CURRENT_DATE`), anula automáticamente el ticket interno (`estado = 'ANULADO'`, `motivo_anulacion`, `anulado_por`, `fecha_anulacion`) en la misma transacción.
   - **`sp_listar_remesas_dia` y `sp_listar_remesas_filtros`:**
     - Incorporan `LEFT JOIN LATERAL` hacia el comprobante base vigente exponiendo `id_comprobante`, `comprobante_numero`, `comprobante_tipo_nombre` y `comprobante_codigo_sunat`, además de aislar `sp_listar_remesas_dia` y `sp_listar_remesas_filtros` por `r.id_empresa = v_empresa` (`RN-LOG-02`).
2. **Frontend — Bandeja de Recepción de Giros ([`src/views/remesas/componentes/TablaRemesasDia.jsx`](../../src/views/remesas/componentes/TablaRemesasDia.jsx)):**
   - Columna `Estado / CPE` con badge interactivo del comprobante emitido (abre `ModalImprimirComprobante`) o acceso rápido `+ Emitir CPE` (navega a `/facturacion/emitir?id_remesa={id_remesa}`).
   - Acción dedicada `facturar` en la fila y alerta preventiva dentro del modal `Anular Remesa` cuando existe CPE fiscal vigente (`RN-FAC-22`).
   - Cálculo exacto en centavos enteros (`aCentavosEnteros` + `deCentavosAMonto`) para el total de cada fila (`RN-FIN-01`).

---

## 10. Fase F6 Implementada — Historial de Facturación, Anulación y Notas de Crédito/Débito (`/facturacion/historial`) (2026-10-30 11:51)

1. **Consola de Historial ([`src/views/facturacion/HistorialFacturacion.jsx`](../../src/views/facturacion/HistorialFacturacion.jsx)):**
   - Filtros por rango de fechas, sucursal (según rol: `CAJERO` ve su sucursal activa; `ADMIN`/`SUPERVISOR` pueden filtrar por cualquier sucursal o `"Todas"`, `RN-FAC-24`), tipo de comprobante (`01`, `03`, `07`, `08`, `00`), serie, moneda (`PEN`/`USD`), estado (`EMITIDO`, `ANULADO`) y buscador de texto libre.
   - Tarjetas superiores con resumen monetario por divisa (`PEN` y `USD`): Total Gravado, Total Exonerado/Inafecto, Total IGV y Total Emitido Vigente (`RN-FAC-15`, `RN-FIN-01`).
   - Tabla principal con `DataTableGenerico` (compatible con modo oscuro) y fila expandible con detalle tributario y de auditoría.
2. **Modales de Nota de Crédito/Débito y Anulación de Ticket Interno:**
   - **Modal de Emisión de Nota de Crédito (`07`) / Nota de Débito (`08`):** carga las series activas de la sucursal del comprobante referenciado, admite correlativo manual en series de contingencia (`RN-FAC-18`), exige motivo detallado (`RN-AUD-02`) y solicita **PIN de autorización de supervisor** (`'ANULACION_COMPROBANTE'`) cuando el rol es `CAJERO` (`RN-FAC-21`). Al emitir una Nota de Crédito (`07`), anula el comprobante original, libera la remesa (`RN-FAC-06`, `RN-FAC-19`) y abre `ModalImprimirComprobante` con la nota generada.
   - **Modal de Anulación de Ticket Interno (`00`):** disponible únicamente el mismo día de su emisión (`RN-FAC-20`), exigiendo motivo y PIN de supervisor para `CAJERO` (`RN-FAC-21`).
3. **Enrutamiento ([`src/routes.js`](../../src/routes.js)):**
   - Conectada la ruta `/facturacion/historial` con `React.lazy(() => import('./views/facturacion/HistorialFacturacion'))`.

---

## 11. Fase F8 Implementada — Reporte de Registro de Ventas (`/reportes/facturacion`) (2026-10-30 12:05)

1. **Vista Contable del Registro de Ventas e Ingresos ([`src/views/reportes/ReporteFacturacion.jsx`](../../src/views/reportes/ReporteFacturacion.jsx)):**
   - **Filtros Contables Completos (`RN-FAC-26`):**
     - Botones de acceso rápido a periodos: `"Hoy"`, `"Mes Actual"`, `"Mes Anterior"` y `"Últimos 30 días"`.
     - Rango de fechas `Desde` / `Hasta`.
     - Selector de sucursal (`CAJERO` bloqueado a su sucursal activa; `ADMIN`/`SUPERVISOR` pueden consultar `"Todas las sucursales"` o una específica, `RN-FAC-24`).
     - Selector de alcance tributario: `"Todos"`, `"Solo Fiscales SUNAT (01/03/07/08)"` o `"Solo Tickets Internos (00)"`.
     - Filtro por tipo de comprobante, serie asociada a la sucursal, moneda (`Todas`, `PEN`, `USD`), estado (`Todos`, `EMITIDO`, `ANULADO`) y buscador de texto libre por cliente, documento, serie-correlativo o código de remesa.
   - **Tarjetas de Totales Contables Netos con Convención de Signos (`RN-FIN-01`, `RN-FAC-26`):**
     - Cálculos efectuados en centavos enteros (`aCentavosEnteros` + `deCentavosAMonto`).
     - Los comprobantes vigentes (`estado = 'EMITIDO'`) suman (`+1`).
     - Las **Notas de Crédito (`07`)** restan (`-1`) de Base Gravada, Exonerada/Inafecta, IGV y Total Facturado Neto.
     - Los comprobantes `ANULADO` no suman ni restan en los totales contables del periodo.
     - Indicador desglosado para Soles (`PEN`) y Dólares (`USD`), con desglose de comprobantes emitidos, notas de crédito emitidas y comprobantes anulados.
   - **Tabla con `DataTableGenerico` y Fila Expandible (`RN-FAC-26`):**
     - Visualización clara con tachado en comprobantes anulados y badge negativo en rojo para Notas de Crédito (`07`).
     - Fila expandible con detalle tributario, dirección del cliente, comprobante de referencia (NC/ND), sustentación de anulación y usuario emisor/anulador.
     - Acción en fila para previsualizar/reimprimir el comprobante térmico 80 mm o A4 y compartir por WhatsApp (`ModalImprimirComprobante`).
   - **Exportación Estructurada CSV / Excel (`RN-FAC-26`):**
     - Generación de archivo `.csv` con prefijo BOM UTF-8 (`\uFEFF`) para compatibilidad directa con Microsoft Excel (respetando caracteres latinos, tildes y formato numérico).
     - Columnas contables formales: Periodo, Fecha Emisión, Hora, Cód. SUNAT, Tipo Comprobante, Alcance, Serie, Correlativo (padded a 8 dígitos), Número Completo, Tipo Doc. Cliente, Nro. Doc. Cliente, Razón Social, Cód. Remesa, Sucursal, Moneda, Tipo Cambio, % IGV, Op. Gravada Contable, Op. Exonerada Contable, Op. Inafecta Contable, IGV Contable, Importe Total Contable, Importe Original Comprobante, Estado, Estado SUNAT, Comprobante Ref. y Motivo/Observación.
     - Filas finales de resumen neto contable para Soles (`PEN`) y Dólares (`USD`) con conteo de comprobantes vigentes.
2. **Enrutamiento ([`src/routes.js`](../../src/routes.js)):**
   - Reemplazo del componente marcador `Blank` por la carga perezosa `React.lazy(() => import('./views/reportes/ReporteFacturacion'))` en la ruta `/reportes/facturacion`.

---

## 12. Pruebas Realizadas y Verificaciones Técnicas

- **2026-10-30 09:23 (-05:00):** `npm run build` (Vite 8.2.2) ejecutado con éxito tras Fase F1 (`Exit code: 0`, 4018 módulos transformados en 4.57s).
- **2026-10-30 09:50 (-05:00):** `npm run build` (Vite 8.2.2) ejecutado con éxito tras Fase F2 (`Exit code: 0`, 4018 módulos transformados en 4.51s).
- **2026-10-30 10:22 (-05:00):** Verificación en Node de `validarRucModulo11`, `calcularDesgloseTributario`, `formatMoneyDivisa` y `construirCadenaQrSunat` + `npm run build` exitoso tras Fase F3 (`Exit code: 0`, 4018 módulos transformados en 4.59s).
- **2026-10-30 10:34 (-05:00):** `npm run build` (Vite 8.2.2) ejecutado con éxito tras Fase F4 (`Exit code: 0`, 4022 módulos transformados en 4.67s).
- **2026-10-30 11:35 (-05:00):** `npm run build` (Vite 8.2.2) ejecutado con éxito tras Fase F5 (`Exit code: 0`, 4022 módulos transformados en 3.94s).
- **2026-10-30 11:49 (-05:00):** `npm run build` (Vite 8.2.2) ejecutado con éxito tras Fase F6 (`Exit code: 0`, 4023 módulos transformados en 4.59s).
- **2026-10-30 12:01 (-05:00):** `npm run build` (Vite 8.2.2) ejecutado con éxito tras Fase F8 (`Exit code: 0`, 4024 módulos transformados en 4.18s, empaquetando `ReporteFacturacion.jsx`).
- **Pendiente de verificar:** Ejecución de los bloques SQL de Fase F1, Fase F2 y Fase F5 en el editor SQL de Supabase y pruebas funcionales en navegador.

---

## 13. Documentación de Cierre del Módulo — Solución Real Implementada (Requisitos GEMINI.md 1 al 10)

### 1. Resumen del Objetivo y Alcance del Módulo
El **Módulo de Facturación y Comprobantes (`MOD-16`)** permite registrar, emitir, reimprimir, anular y auditar comprobantes de pago (**Factura `01`, Boleta de Venta `03`, Nota de Crédito `07`, Nota de Débito `08` y Ticket/Nota de venta interna `00`**) derivados exclusivamente de la comisión cobrada en el servicio de giros y remesas (`remesas.comision > 0`). El módulo opera de forma manual posterior al giro, con aislamiento estricto multi-empresa (`RN-LOG-02`), inmutabilidad transaccional (`RN-AUD-01`), control atómico de series y correlativos por sucursal, soporte para series físicas de contingencia, snapshot inmutable del cliente adquirente, y reportabilidad contable en el Registro de Ventas.

### 2. Reglas de Negocio Acordadas (`RN-FAC-01` a `RN-FAC-26`)
- **Alcance (`RN-FAC-01` a `RN-FAC-03`):** Registro interno estructurado preparado para OSE/PSE en F7. Se factura únicamente la comisión. Códigos SUNAT soportados: `01`, `03`, `07`, `08`, `00`.
- **Disparadores (`RN-FAC-04` a `RN-FAC-07`):** Emisión manual posterior desde `/facturacion/emitir`. Sin caducidad temporal. Un solo comprobante base vigente por remesa (relación 1 a 1).
- **Cliente Adquirente (`RN-FAC-08` a `RN-FAC-11`):** Cliente identificado obligatorio (`id_cliente NOT NULL`). Remitente sugerido por defecto, modificable a otro cliente del padrón. Bloqueo estricto para estado `BLOQUEADO` y alerta visual para `OBSERVADO`. Factura (`01`) exige RUC válido con algoritmo Módulo 11 y prefijos 10/15/16/17/20. Snapshot inmutable en `comprobantes`.
- **Impuestos y Moneda (`RN-FAC-12` a `RN-FAC-15`):** La comisión ya incluye IGV (`monto_total = remesas.comision`). Tasa (`18.00%`) y tipo de afectación (`10` Gravada, `20` Exonerada, `30` Inafecta) configurables por empresa. Ticket interno (`00`) no desglosa IGV (`monto_inafecto = monto_total`). Moneda heredada de la remesa (`PEN`/`USD`); `USD` exige tipo de cambio vigente. Cuadre exacto en centavos enteros (`RN-FIN-01`).
- **Numeración y Series (`RN-FAC-16` a `RN-FAC-18`):** Series configuradas por `(id_empresa, id_sucursal, id_tipo_comprobante, serie)`. Se emite con la serie de la sucursal de origen de la remesa. Administración exclusiva para `ADMIN` (bloqueo de edición si hay comprobantes emitidos). Incremento atómico con `SELECT ... FOR UPDATE` (8 dígitos `'00000001'`). Soporte de series de contingencia con ingreso manual de correlativo.
- **Anulación y Correcciones (`RN-FAC-19` a `RN-FAC-22`):** Factura y Boleta se anulan exclusivamente mediante Nota de Crédito (`07`), cambiando el estado original a `ANULADO`. Ticket interno (`00`) se anula directamente solo el mismo día de emisión (`RN-FAC-20`). `CAJERO` requiere PIN de supervisor (`'ANULACION_COMPROBANTE'`). `sp_anular_remesa` bloquea anulación de remesas con Factura/Boleta vigente y anula automáticamente el Ticket interno del día.
- **Caja y Permisos por Rol (`RN-FAC-23` a `RN-FAC-24`):** `CAJERO` requiere caja `ABIERTA` hoy (`fecha_apertura::date = CURRENT_DATE`). `ADMIN` y `SUPERVISOR` emiten sin caja abierta. No impacta `movimientos_caja`. Forma de pago fija `'CONTADO'`. `CAJERO` ve su sucursal activa; `ADMIN`/`SUPERVISOR` ven todas las sucursales.
- **Impresión y Reportes (`RN-FAC-25` a `RN-FAC-26`):** Ticket 80 mm con plantilla corporativa y QR fiscal en base64; Formato A4; descarga PDF; compartir por WhatsApp (`wa.me`). Registro de Ventas contable con exportación a `.csv` (BOM UTF-8) y resta de Notas de Crédito (`07`).

### 3. Casuísticas Identificadas (Excepciones y Casos Límite)
1. **Remesa con comisión cero (`comision = 0.00`):** No se permite emitir comprobante tributario sobre comisiones inexistentes.
2. **Cliente con RUC inválido solicitando Factura:** Rechazado en frontend y backend por validación de Módulo 11.
3. **Cliente con estado `BLOQUEADO` en el padrón:** Bloqueo preventivo de la emisión hasta regularización de su estado.
4. **Cliente con estado `OBSERVADO`:** Se notifica advertencia al operador pero se permite continuar con la emisión.
5. **Intento de duplicidad de comprobante para una misma remesa:** Bloqueado en base de datos por índice único condicional `idx_comprobantes_remesa_vigente_unico`.
6. **Emisión con serie de contingencia física:** Cajero digita el correlativo preimpreso en el talonario; el sistema valida que no exista previamente y no avanza el contador automático.
7. **Anulación de Ticket interno de fecha anterior:** Rechazada en backend con mensaje explicativo; solo se admite el mismo día.
8. **Anulación de Factura o Boleta sin Nota de Crédito:** Prohibido cambiar a `ANULADO` directamente; el sistema exige generar la Nota de Crédito referenciada.
9. **Cajero intentando anular sin autorización:** Requiere código PIN temporal de 6 dígitos con acción `'ANULACION_COMPROBANTE'` o `'GENERICO'`.
10. **Intento de anulación de una remesa que tiene Factura o Boleta vigente:** `sp_anular_remesa` bloquea la operación hasta que se anule el CPE mediante Nota de Crédito.
11. **Anulación de remesa con Ticket interno emitido hoy:** `sp_anular_remesa` anula atómicamente el ticket interno en la misma transacción.
12. **Manejo de Notas de Crédito en el Registro de Ventas:** Deben restar (`-1`) en las columnas contables para no inflar la facturación neta ni el débito fiscal.

### 4. Cómo se Resolvió Cada Casuística y Validaciones del Sistema
- **Cálculo Tributario:** Se implementó `calcularDesgloseTributario` en `src/utils/validaciones.js` operando en centavos enteros (`aCentavosEnteros`), garantizando que `montoGravado + totalIgv === montoTotal` sin discrepancias por decimales flotantes (`RN-FIN-01`).
- **Validación RUC Módulo 11:** Implementada en JavaScript (`validarRucModulo11`) y en PostgreSQL (`fn_validar_ruc_modulo11`) verificando longitud (11), prefijo (10, 15, 16, 17, 20) y cálculo de dígito ponderado [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].
- **Candado de Unicidad:** Índice `idx_comprobantes_remesa_vigente_unico` en PostgreSQL sobre `comprobantes (id_remesa)` donde `id_comprobante_referencia IS NULL AND estado = 'EMITIDO'`.
- **Atomicidad de Correlativos:** Procedimiento `sp_emitir_comprobante` ejecuta `SELECT correlativo_actual FROM numeracion_comprobantes WHERE id_numeracion = ... FOR UPDATE`, incrementando en 1 y formateando a 8 dígitos con `LPAD`.
- **Integridad de Remesas:** `sp_anular_remesa` verifica la existencia de comprobantes fiscales activos antes de modificar el estado de la remesa.
- **Registro de Ventas Neto:** `ReporteFacturacion.jsx` aplica multiplicador `-1` a comprobantes con `codigo_sunat = '07'`, excluye comprobantes `ANULADO` de los totales vigentes y exporta un archivo CSV con cabeceras SUNAT y codificación `\uFEFF`.

### 5. Cambios Relevantes en Frontend, Backend y Base de Datos
- **Base de Datos (`src/database/`):**
  - `schema_RH.sql`: Parámetros `tipo_afectacion_igv` y `porcentaje_igv` en `empresas`.
  - `schema_remesas.sql`: Columnas `codigo_sunat` en `tipo_comprobante`; `es_contingencia` y `activo` en `numeracion_comprobantes`; `id_sucursal`, `id_caja`, snapshot del cliente y auditoría de anulación en `comprobantes`; FK `ON DELETE RESTRICT` en `comprobantes_detalle`.
  - `crud_tickets_comprobantes.sql`: 11 funciones y procedimientos almacenados (`fn_validar_ruc_modulo11`, `sp_obtener_configuracion_tributaria_empresa`, `sp_guardar_configuracion_tributaria_empresa`, `sp_obtener_contexto_emision_comprobante`, `sp_listar_remesas_facturables`, `sp_emitir_comprobante`, `sp_emitir_nota_credito_debito`, `sp_anular_comprobante_interno`, `sp_listar_comprobantes`, `sp_obtener_comprobante_detalle` y administración de catálogo).
  - `crud_remesas.sql`: Modificación de `sp_anular_remesa`, `sp_listar_remesas_dia` y `sp_listar_remesas_filtros`.
  - `crud_mensajes_autorizaciones.sql`: Acción `'ANULACION_COMPROBANTE'` soportada.
- **Servicios y Utilidades Frontend (`src/services/` y `src/utils/`):**
  - `src/utils/validaciones.js`: `validarRucModulo11`, `aCentavosEnteros`, `deCentavosAMonto`, `calcularDesgloseTributario`, `formatMoneyDivisa` y `construirCadenaQrSunat`.
  - `src/services/comprobantesService.js`: Refactorización multi-empresa con token.
  - `src/services/facturacionService.js`: Capa de servicio RPC desacoplada para emisión, notas de crédito, anulación y consultas.
- **Vistas y Componentes UI (`src/views/` y `src/routes.js`):**
  - `src/views/admin/ComprobantesAdmin.jsx`: Catálogo administrativo con soporte de código SUNAT y switch de contingencia.
  - `src/views/facturacion/ComprobantePDF.jsx`: Plantilla dual 80 mm y A4 con QR fiscal.
  - `src/views/facturacion/ModalImprimirComprobante.jsx`: Modal interactivo conmutador con WhatsApp y descarga.
  - `src/views/facturacion/EmitirComprobante.jsx`: Consola de emisión manual vinculada a remesas.
  - `src/views/remesas/componentes/TablaRemesasDia.jsx`: Badge de CPE y botón rápido de emisión en bandeja de giros.
  - `src/views/facturacion/HistorialFacturacion.jsx`: Historial con emisión de NC/ND y anulación con PIN.
  - `src/views/reportes/ReporteFacturacion.jsx`: Consola de Registro de Ventas y exportador CSV/Excel.
  - `src/routes.js`: Rutas `/facturacion/emitir`, `/facturacion/historial` y `/reportes/facturacion`.

### 6. Decisiones Técnicas y Funcionales Importantes y Justificación
- **Emisión manual posterior vs. automática en ventanilla:** Permite registrar remesas con máxima agilidad física sin trabas en ventanilla y facturar posteriormente según la exigencia del cliente (`RN-FAC-04`).
- **Solo se factura la comisión:** El capital del giro es dinero de terceros y no constituye ingreso gravable para la empresa; solo la comisión remanente es hecho generador de renta e IGV (`RN-FAC-02`).
- **Snapshot inmutable en `comprobantes`:** Los datos de razón social, RUC o dirección quedan congelados en el comprobante al momento de emitirse, protegiendo la validez fiscal histórica si el cliente cambia de datos en el padrón maestro (`RN-FAC-11`).
- **Operaciones monetarias en centavos enteros:** Garantiza total exactitud en JavaScript sin discrepancias por coma flotante (`RN-FIN-01`).
- **Inmutabilidad absoluta (`ON DELETE RESTRICT` y sin `DELETE`):** Cumplimiento estricto de auditoría tributaria y empresarial (`RN-AUD-01`).

### 7. Comparativa del Plan de Implementación vs. Lo Realmente Desarrollado
| Fase Planificada | Alcance Inicial | Estado Real Desarrollado | Diferencias Relevantes |
| :--- | :--- | :---: | :--- |
| **Fase F0** | Diagnóstico y 26 reglas de negocio | **100% Completada** | Se afinaron casuísticas de anulación automática de tickets internos del día en `sp_anular_remesa`. |
| **Fase F1** | Blindaje de catálogo de tipos y series | **100% Completada** | Se añadieron validaciones para impedir alterar series con comprobantes emitidos. |
| **Fase F2** | Modelo SQL y motor transaccional de emisión/anulación | **100% Completada** | Se incorporó índice único parcial `idx_comprobantes_remesa_vigente_unico` e integración de PIN. |
| **Fase F3** | Validadores frontend y capa de servicios | **100% Completada** | Implementación de desglose tributario en centavos enteros con garantía de cuadre exacto. |
| **Fase F4** | Vista de emisión y formatos de impresión | **100% Completada** | Soporte para alternar en vivo entre Ticket 80 mm y Formato A4, más botón de compartir en WhatsApp. |
| **Fase F5** | Integración con Recepción de Remesas | **100% Completada** | Badge interactivo en `TablaRemesasDia.jsx` con enlace directo de emisión y reimpresión. |
| **Fase F6** | Historial de Facturación y Notas de Crédito/Débito | **100% Completada** | Modales dedicados de emisión de NC/ND y anulación de Ticket Interno del día con consumo de PIN. |
| **Fase F7** | Integración con Proveedor OSE/PSE (SUNAT) | **Postergada** | Diferida de común acuerdo (`RN-FAC-01`) para una etapa posterior de homologación de credenciales. |
| **Fase F8** | Reporte de Registro de Ventas | **100% Completada** | Filtros avanzados, tarjetas netas con convención de signos y exportación estructurada CSV/Excel con BOM UTF-8. |

### 8. Pruebas Realizadas y Resultados
- Pruebas unitarias de algoritmos en Node (`validarRucModulo11`, `calcularDesgloseTributario`, `formatMoneyDivisa`, `construirCadenaQrSunat`): **Pasaron con éxito.**
- Pruebas de compilación Vite en producción (`npm run build`): **7 compilaciones ejecutadas exitosamente**, cerrando en `4024 módulos transformados en 4.18s` con `Exit code: 0`.

### 9. Módulos, Funcionalidades, Limitaciones y Dudas Pendientes
- **Limitaciones conocidas:**
  - El módulo emite y almacena comprobantes de forma interna (`estado_sunat = 'PENDIENTE'`). No se conecta en tiempo real a webservices de SUNAT/OSE/PSE hasta la ejecución de la Fase F7.
  - La anulación directa de tickets internos (`00`) está restringida al día calendario de emisión; si transcurre el día, debe gestionarse administrativamente.
- **Pendiente de despliegue en BD:** Ejecutar las funciones y procedimientos de `crud_tickets_comprobantes.sql` y `crud_remesas.sql` en el entorno Supabase de pruebas/producción.

### 10. Actualización Documental e Índices Relacionados
- Actualizado [`docs/modulos/facturacion.md`](../../docs/modulos/facturacion.md) con el historial y el cierre de las 10 directrices.
- Actualizado [`docs/ESTADO_PROYECTO.md`](../../docs/ESTADO_PROYECTO.md) con el checklist completo en estado `[x]`.
- Actualizado [`docs/MODULOS.md`](../../docs/MODULOS.md) marcando `MOD-16` como 100% Operativo.
- Fecha y hora de cierre: **2026-10-30 12:05:00-05:00**.

