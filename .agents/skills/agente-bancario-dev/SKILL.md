---
name: agente-bancario-dev
description: >-
  Guía y directrices esenciales para el desarrollo del proyecto de Panel Administrativo
  para Agente Bancario y Remesas. Incluye reglas estrictas de manejo monetario e inmutabilidad.
---

# Desarrollo para Agente Bancario & Remesas

Esta skill proporciona el contexto y las directrices obligatorias al momento de modificar, refactorizar o agregar funcionalidades al proyecto de Agente Bancario y Remesas.

## 1. Reglas de Negocio Críticas (¡OBLIGATORIAS!)

### 💰 Precisión Monetaria

- **PROHIBIDO** el uso de operaciones de punto flotante desprotegidas nativas de JavaScript (`0.1 + 0.2`).
- Todos los cálculos monetarios deben preservar **2 decimales**.
- Utiliza coerción numérica explícita y/o librerías especializadas (como `dinero.js`, `currency.js` o formateadores propios del utils del proyecto).
- Asegúrate de que el frontend envíe los datos al backend de tal forma que concuerde con un `numeric(12,2)`.

### 🛡️ Inmutabilidad y Trazabilidad (NO DELETE)

- **NUNCA** ejecutes una operación de borrado físico (`DELETE`) de transacciones.
- Para anular una operación, debes generar una transacción de **contra-asiento** o ejecutar un cambio de estado lógico (ej: `estado: 'anulado'`).
- Toda anulación requiere **auditoría obligatoria**, registrando:
  - Usuario responsable.
  - Caja activa.
  - Timestamp exacto.
  - Número de operación afectada.
  - Motivo de la anulación.

### 💱 Multi-divisa

- Soporte estricto para **Soles (PEN)** y **Dólares (USD)**.
- Se debe registrar obligatoriamente el **tipo de cambio pactado** en el instante exacto en que ocurre la operación.

---

## 2. Estándares Técnicos y Arquitectura

- **React 19:** Utiliza componentes funcionales y Hooks estrictamente. No se permiten Class Components.
- **CoreUI + Bootstrap 5:** Construye las vistas importando componentes de `@coreui/react` (ej. `CCard`, `CButton`, `CFormInput`). Usa utilidades de Bootstrap 5 para el layout (ej. `mb-3`, `d-flex`).
- **Estado Global:** `Redux 5.x` debe usarse principalmente para estado de la sesión, caja activa, o visibilidad de la UI (theme, sidebar). Para estado transaccional, prefiere estado local o librerías de data-fetching si aplica.
- **Rutas (Lazy Loading):** Todas las vistas deben registrarse en `routes.js` utilizando `React.lazy()` para optimizar el bundle.

---

## 3. Mejores Prácticas en Formularios

- Utiliza `react-hook-form` junto con los validadores definidos en `utils/validaciones.js`.
- Los campos numéricos de dinero deben tener `type="number"` y configurarse apropiadamente con `step="0.01"`, restringiendo valores negativos con `min="0"` a menos que sea un contra-asiento explícito.
- Implementa confirmaciones visuales (modales o alertas) antes de ejecutar cualquier transacción irreversible.
- Realiza las preguntas adecuadas antes de ejecutar cambios de código y/o elaborar el Plan
- NO llames a procedimientos almacenados directamente en unn momdal, formulario, etc... usa siempre un modulo rehusable al estilo que estilo src/services/, dentro del modulo puedes llamar a los procedimientos almacenados. Dentro del modulo ten encuenta que este puede ser llamado desde varios modales,formulario, etc...
  - un ejemplo de esto es employeeServices.js
