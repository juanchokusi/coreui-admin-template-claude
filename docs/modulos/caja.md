# Módulo: Control de Caja Diaria y Arqueos

**Estado:** En desarrollo (Apertura y Movimientos 65% | Cierre pendiente)  
**Ruta Frontend:** `/caja/apertura`, `/caja/cajas`  
**Vistas y Componentes:** [`AperturaCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx), [`GestionCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx), [`PanelMovimientosCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/PanelMovimientosCaja.jsx)  
**Servicio Principal:** [`src/services/cajaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/cajaService.js)  
**Tablas BD:** `cajas`, `movimientos_caja`, `arqueo_caja`, `detalle_arqueo`, `conceptos`

---

## 1. Propósito y Alcance

Garantizar la custodia, registro y cuadre del dinero en efectivo que maneja cada cajero en ventanilla, abarcando desde el conteo inicial obligatorio (arqueo de apertura), el registro de ingresos y egresos diarios, hasta el cuadre ciego y cierre de turno.

---

## 2. Apertura de Caja y Arqueo por Denominaciones

Para iniciar operaciones en ventanilla, el cajero debe completar el arqueo físico desglosando las cantidades por cada denominación de moneda nacional:

| Tipo | Denominaciones Aceptadas |
| :--- | :--- |
| **Billetes** | S/ 200, S/ 100, S/ 50, S/ 20, S/ 10 |
| **Monedas** | S/ 5.00, S/ 2.00, S/ 1.00, S/ 0.50, S/ 0.20, S/ 0.10 |

### 2.1. Dinámica de Arqueo
- **Cálculo Derivado:** El totalizador de dinero se calcula en tiempo real en la interfaz sumando el producto de cada denominación por su cantidad ingresada.
- **Arrastre de Saldo:** La aplicación consulta a la base de datos el `saldo_final` del turno previo cerrado para contrastarlo contra el arqueo físico actual.
- **Autorización por Descuadre:** Si la diferencia (`totalArqueo - saldoAnterior`) es distinta de cero (`0.00`), el procedimiento `sp_aperturar_caja` exige un PIN o código de autorización de supervisor (`p_codigo_supervisor`). Si no coincide, la transacción se revierte.

---

## 3. Movimientos Diarios de Caja (`movimientos_caja`)

Durante el turno, el cajero puede registrar transacciones manuales complementarias a las remesas:
- **Naturaleza:** `INGRESO` o `EGRESO`.
- **Conceptos Catalogados:** Cargas operativas asociadas a la tabla `conceptos` (refrigerios, útiles, pago de servicios locales, etc.).
- **Vínculo con Remesas:** Los pagos de remesas en efectivo generan automáticamente un egreso referenciando la llave `id_remesa`.
- **Anulaciones:** Todo movimiento anulado no se borra; genera un contra-asiento de signo inverso preservando la auditoría completa.

---

## 4. Estado de Implementación y Tareas Pendientes

- [x] Maquetación completa de la vista `AperturaCaja.jsx` con desglose de denominaciones.
- [x] Lógica de estado dinámico y totalización matemática en frontend.
- [x] Procedimiento almacenado `sp_aperturar_caja` con parámetro `p_codigo_supervisor`.
- [x] Panel de movimientos de caja y consulta de resumen de caja activa en `GestionCaja.jsx`.
- [x] Estandarización de formato de moneda (`formatMoneySoles`) a `S/. 1,944.57` en tarjetas resumen (Saldo Inicial, Ingresos, Egresos, Saldo Físico) y tabla de libro diario.
- [ ] **Pendiente Inmediato:** Integrar la llamada asíncrona de `cajaService.aperturarCaja` con el formulario, manejando modales de PIN de supervisor en caso de descuadre.
- [ ] **Pendiente:** Construir la vista y flujo para el Arqueo Ciego y Cierre de Caja al finalizar el turno (`sp_cerrar_caja`).
