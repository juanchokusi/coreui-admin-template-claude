# Módulo: Remesas — Recepción y Envío

**Estado:** Operativo  
**Ruta Frontend:** `/remesas/recepcion`  
**Vistas y Componentes:** [`ReceptorRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/ReceptorRemesas.jsx), [`FormularioNuevaRemesa.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/FormularioNuevaRemesa.jsx), [`TablaRemesasDia.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/TablaRemesasDia.jsx)  
**Servicio Principal:** [`src/services/remesasService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/remesasService.js)  
**Tablas BD:** `remesas`, `remesas_fracciones`, `vouchers` (en `schema_remesas.sql`)

---

## 1. Propósito y Alcance

Permitir a los operadores en ventanilla registrar el envío de dinero (remesa/giro) solicitado por un cliente remitente hacia un beneficiario en cualquier sucursal destino de la red, recaudando los fondos en efectivo o cuenta y emitiendo el comprobante correspondiente.

---

## 2. Flujo Operativo de Recepción

```mermaid
flowchart TD
    A[Cliente acude a ventanilla en Sucursal Origen] --> B[Operador busca o crea Remitente]
    B --> C[Operador busca o crea Beneficiario]
    C --> D[Selecciona Sucursal Destino]
    D --> E[Define Canal de Entrega: Efectivo / Cuenta / Billetera]
    E --> F[Ingresa Monto, Moneda PEN/USD y Comisión]
    F --> G{¿El cliente solicita pago en partes?}
    G -- Sí --> H[Configura Fracciones de Remesa]
    G -- No --> I[Remesa de pago único]
    H --> J[Confirmación y Recaudación del Efectivo]
    I --> J
    J --> K[Llamada a Supabase: sp_guardar_remesa o sp_registrar_remesa_fraccionada]
    K --> L[Generación e Impresión de Ticket Térmico]
    L --> M[Remesa en estado REGISTRADA disponible para entrega]
```

---

## 3. Características Funcionales

1. **Autodetección de Origen:** La sucursal origen y el empleado recaudador se toman de manera inviolable desde la sesión activa (`useSession`).
2. **Cálculo de Tarifas en Tiempo Real:** Interfaz con cálculo automático de totales (`Total a Pagar = Monto + Comisión + Otros Gastos`).
3. **Soporte Multidivisa:** Permite fijar moneda en Soles o Dólares, ingresando el tipo de cambio pactado cuando aplica conversión.
4. **Fraccionamiento de Envío:** Posibilidad de fraccionar una remesa en múltiples cuotas (`p_fracciones`), facilitando cobros parciales por parte del beneficiario.
5. **Bandeja de Envíos del Día:** Tabla interactiva inferior (`TablaRemesasDia.jsx`) que lista las operaciones efectuadas durante el turno, con opciones para reimprimir ticket, anular remesa o adjuntar voucher.
6. **Gestión In Situ de Cuentas/Billeteras del Beneficiario:** Mediante el modal [`ModalCreacionRapidaClientes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/clientes/componentes/ModalCreacionRapidaClientes.jsx) y [`CardGenerico.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/CardGenerico.jsx), el operador puede registrar nuevas cuentas bancarias o billeteras digitales y editar datos básicos filiatorios (`sp_editar_datos_basicos_cliente`) del beneficiario en tiempo real.

---

## 4. Procedimientos Almacenados Involucrados

- `sp_guardar_remesa`: Inserción atómica de la remesa estándar, generación de código correlativo y registro de auditoría.
- `sp_registrar_remesa_fraccionada`: Registra la remesa cabecera y desglosa los montos hijos en `remesas_fracciones`.
- `sp_listar_remesas_dia`: Obtiene las remesas generadas en la sucursal actual para el día en curso.
- `sp_anular_remesa`: Anulación justificada con cambio de estado lógico y trazabilidad.

---

## 5. Reglas de Negocio Clave

- **Código de Remesa:** Cada envío recibe un código único alfanumérico para su cobro.
- **Canal Exclusivo por Remesa:** El beneficiario debe tener definido con precisión cómo cobrará (Efectivo en ventanilla, depósito en cuenta bancaria registrada o abono a billetera digital).

---

## 6. Casuísticas y Correcciones Técnicas

### 6.1 Corrección de Sintaxis BigInt (`p_id_billetera_digital` y `p_id_cuenta_cliente`)
- **Problema Detectado:** Al agregar una nueva billetera o cuenta desde `ModalCreacionRapidaClientes.jsx`, se generaban IDs sintéticos (`'temp-bill-' + Math.random()`), provocando el error `invalid input syntax for type bigint` en `sp_guardar_remesa`.
- **Solución Implementada:**
  1. En `ModalCreacionRapidaClientes.jsx`: se eliminaron los IDs temporales y se implementó el refresco automático inmediato invocando `buscarCliente()` tras guardar, obteniendo los identificadores `bigint` reales autogenerados por PostgreSQL.
  2. En `FormularioNuevaRemesa.jsx`: se eliminó una instancia duplicada de `ModalCreacionRapidaClientes` en el JSX y se forzó la coerción a números enteros positivos antes de armar el payload.
  3. En `remesasService.js`: se incorporó la función utilitaria `parseBigIntOrNull` para blindar `p_id_billetera_digital` y `p_id_cuenta_cliente` tanto en `guardarRemesa` (estándar y fraccionada) como en `actualizarRemesa`.

### 6.2 Modernización con `SelectGenerico` y Logotipos en Modal Rápido
- **Implementación:** Se reemplazaron los selects nativos (`CFormSelect`) en [`ModalCreacionRapidaClientes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/clientes/componentes/ModalCreacionRapidaClientes.jsx) por [`SelectGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/SelectGenerico.jsx).
- **Logotipos Dinámicos y Vectoriales:** Mediante [`LogoEntidad`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/LogoEntidad.jsx) y `formatOptionLabel`:
  - **Billeteras:** Muestra `LogoEntidad` (URL remota o vector SVG) + `nombre` de la billetera.
  - **Bancos:** Muestra `LogoEntidad` (URL remota o vector SVG) + `abreviatura` del banco.
- **Portabilidad Modal:** Gracias a `menuPortalTarget={document.body}` en `SelectGenerico`, el desplegable no se recorta con el overflow del modal.

