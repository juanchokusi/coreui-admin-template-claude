# Project Context: Panel Administrativo - Remesas & Agente Bancario

## 1. Executive Summary & Domain Context

- **Industry/Domain:** Panel de administración (Admin Dashboard SPA) para operaciones de Agente Bancario multientidad y servicio de Remesas/Giros (nacionales e internacionales).
- **Core Operations:**
  - **Agente Bancario:** Depósitos, retiros, transferencias y recaudación de servicios públicos/privados.
  - **Remesas:** Registro de envíos, liquidación/pago de giros en ventanilla, cancelaciones y emisión de comprobantes.
  - **Control de Caja:** Apertura de turno, arqueos periódicos, cuadre ciego y cierre de caja diario.
- **Strict Business Rules:**
  - **Precisión Monetaria:** Prohibido el uso de operaciones de punto flotante desprotegidas en JavaScript. Todos los cálculos deben preservar 2 decimales (`numeric(12,2)` en BD) y manejar coerción numérica explícita.
  - **Trazabilidad e Inmutabilidad:** Prohibido el borrado físico (`DELETE`) de transacciones. Toda anulación genera una transacción de contra-asiento o cambio de estado con auditoría obligatoria (usuario, caja, timestamp, número de operación y log de motivo).
  - **Multi-divisa:** Soporte estricto para Soles (PEN) y Dólares (USD), registrando el tipo de cambio pactado en el instante exacto de la operación.

---

## 2. Tech Stack & Architecture Standards

- **Core:** React 19 (Componentes funcionales, Hooks estrictos).
- **UI Framework:** CoreUI React 5.x (`@coreui/react`) + CoreUI Icons (`@coreui/icons`, `@coreui/icons-react`) + Bootstrap 5.
- **Routing:** React Router DOM 7.x utilizando `HashRouter` para compatibilidad de despliegue estático.
- **Global State:** Redux 5.x + React-Redux (para estado de layout, tema y sesión/caja activa).
- **Build Tool:** Vite 8.x.
- **Backend & Database:** Supabase (PostgreSQL 15+) consumido vía `@supabase/supabase-js`.
- **Form Handling & Validation:** `react-hook-form` + 'utils/validaciones.js'
- **Charts:** Chart.js 4.x con `@coreui/react-chartjs`.
- **Styling:** Sass/SCSS (`scss/style.scss`, `scss/_custom.scss`), variables CSS de CoreUI (`--cui-*`) y utilidades de Bootstrap.
- **Date Utilities:** `date-fns`.

### Patrones Clave

- **Carga Perezosa (Lazy Loading)**: Las vistas de enrutamiento se cargan dinámicamente (`React.lazy()`) envueltas en un límite `<Suspense>`.
- **Gestión de Estado**: Redux gestiona estados globales (como la visibilidad del sidebar y el tema). El estado local se maneja con `useState` o `useReducer`.
- **Temas**: CoreUI maneja temas (claro/oscuro) mediante el hook `useColorModes` y variables CSS (`--cui-*`).

## 3. Directory Structure (`src/`)

El proyecto sigue la convención de CoreUI Admin Dashboard extendida para lógica de negocio:

```text
src/
├── assets/             # Imágenes, logos de bancos/entidades y SVG estáticos
├── components/         # Componentes UI compartidos (AppHeader, AppSidebar, AppFooter, modales base)
│   └── common/         # Componentes transversales (formatters, badges, tablas estándar)
├── layout/             # Componentes envolventes de diseño (DefaultLayout)
├── lib/                # Configuración de clientes (supabaseClient.js / .ts)
├── scss/               # Estilos globales y personalización de temas (style.scss, _custom.scss)
├── services/           # Capa de llamadas a Supabase y APIs (aisladas de las vistas)
├── utils/              # Validadores, formateadores de moneda (PEN/USD) y fechas
├── views/              # Vistas organizadas por dominio funcional:
│   ├── remesas/        # Vistas de remesas
│   ├── caja/           # Apertura, cierre y arqueo de caja
│   ├── dashboard/      # Métricas, KPIs y gráficos de transacciones diarias
│   ├── agentes/        # Vistas de agentes bancarios
│   └── reports/        # Reportes transaccionales y auditoría
├── routes.js           # Definición centralizada de rutas (con React.lazy)
└── store.js            # Store de Redux (layout, sidebarShow, theme, currentShift)
```

---

## 4. Design & Component API (CoreUI 5.x + Bootstrap 5)

El panel implementa un diseño adaptativo basado en la estructura de Sidebar (navegación principal) y Header.

- **Main Navigation:** Gestionada por `AppSidebar` y `routes.js`. Debe ser inmutable por el frontend y respetada en los roles de usuario (Admin, Operador).
- **Color Palette:** Sistema de variables CSS (`--cui-primary`, `--cui-success`, `--cui-danger`, etc.). Uso extensivo de utilidades de Bootstrap para espaciado, flexbox y responsividad.
- **Input Pattern:** Inputs numéricos deben usar `type="number"` con atributos de precisión (step/min) y validación de formato en backend.

---

## 5. Entity Catalog (Supabase / PostgreSQL)

## Modo de trabajo colaborativo para desarrollar módulos

Actúa como analista funcional y desarrollador de software. Antes de programar cualquier módulo, trabaja conmigo para definir su objetivo, reglas de negocio, flujo de trabajo, usuarios y permisos, estructura de datos, interfaz, validaciones e integración con otros módulos.

**Metodología de trabajo:**

1. Hazme preguntas concretas, preferentemente una por una, utilizando un lenguaje claro.
2. No inventes reglas de negocio ni tomes decisiones importantes sin consultarme.
3. Si detectas ambigüedades, contradicciones o casos no contemplados, indícalos y pregúntame cómo resolverlos.
4. Resume mis respuestas y solicita mi aprobación antes de cerrar el análisis funcional.
5. Divide el desarrollo en tareas pequeñas y espera mi aprobación en cada etapa importante.
6. Respeta la arquitectura, las tecnologías, los componentes y las funcionalidades existentes del proyecto.
7. No modifiques código ajeno al módulo sin explicar la necesidad y solicitar mi aprobación.
8. Explícame las decisiones técnicas y el código nuevo para que pueda aprender mientras desarrollamos.
9. Al terminar, verifica los requisitos, ejecuta las pruebas disponibles y documenta los resultados, en context_log.md

**Primera acción:** pregúntame cuál es el módulo que vamos a desarrollar y qué problema debe resolver. No escribas código hasta que hayamos definido y aprobado los requisitos necesarios.
