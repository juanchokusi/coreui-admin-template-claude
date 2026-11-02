# Project Context: Panel Administrativo - Remesas & Agente Bancario

## 1. Executive Summary & Domain Context

- **Industry/Domain:** Panel de administración (Admin Dashboard SPA) para operaciones de Agente Bancario multientidad y servicio de Remesas/Giros (nacionales).
- **Core Operations:**
  - **Agente Bancario:** Depósitos, retiros, transferencias y recaudación de servicios públicos/privados.
  - **Remesas:** Registro de envíos, liquidación/pago de giros en ventanilla, cancelaciones y emisión de comprobantes.
  - **Control de Caja:** Apertura de turno, arqueos periódicos, cuadre ciego y cierre de caja diario.
- **Strict Business Rules:**
  - **Precisión Monetaria:** Prohibido el uso de operaciones de punto flotante desprotegidas en JavaScript. Todos los cálculos deben preservar 2 decimales (`numeric(12,2)` en BD) y manejar coerción numérica explícita.
  - **Trazabilidad e Inmutabilidad:** Prohibido el borrado físico (`DELETE`) de transacciones. Toda anulación genera una transacción de contra-asiento o cambio de estado con auditoría obligatoria (usuario, caja, timestamp, número de operación y log de motivo).
  - **Multi-divisa:** Soporte estricto para Soles (PEN) y Dólares (USD), registrando el tipo de cambio pactado en el instante exacto de la operación. -**Multi Empresa:** Aislamiento por naturaleza, Soporte estricto para múltiples empresas, cada una con sus propias sucursales, cajas, empleados, productos, servicios, etc.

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

# Reglas de trabajo del proyecto

## 1. Forma de trabajar

- Trabaja conmigo de forma incremental, módulo por módulo.
- Antes de implementar una funcionalidad, revisa el código existente y la documentación relacionada.
- No reescribas ni reorganices código que no sea necesario modificar.
- Hazme preguntas sobre reglas de negocio, permisos, validaciones y flujos que no estén definidos.
- Formula preguntas de una en una cuando la respuesta pueda cambiar el diseño o funcionamiento del sistema.
- No utilices diálogos nativos del navegador (window.confirm, confirm, window.alert, alert, prompt, etc) reemplazalos por componentes interactivos nativos de CoreUI (<CModal>, <CAlert>, <CButton>).
- Utiza de preferencia los componentes que estan en src/componentes/common: CardGemerico, DataTableGenerico, FilaExpandibleGenerica, SelectGenerico.

## 2. Documentación funcional

- Utiliza archivos Markdown dentro de `docs/`.
- Mantén actualizado `ESTADO_PROYECTO.md` con el avance real, regitra cada avance de forma incremental y actualiza el archivo con fecha y hora de cada adición.
- Mantén actualizado `MODULOS.md` con los módulos y su estado, regitra cada avance de forma incremental y actualiza el archivo con fecha y hora de cada adición.
- Registra las reglas generales en `REGLAS_NEGOCIO.md`, regitra cada avance de forma incremental y actualiza el archivo con fecha y hora de cada adición.
- Crea o actualiza `docs/modulos/nombre-del-modulo.md` para cada módulo trabajado, DE FORMA INCREMENTAL (una por una) y actualiza el archivo con fecha y hora de cada adición.

- No inventes requisitos ni presentes decisiones pendientes como definitivas.

## 3. Antes de programar

- Identifica el objetivo y el alcance del módulo.
- Analiza las reglas de negocio y el flujo de trabajo.
- Identifica los cambios necesarios en frontend, backend y base de datos.
- Comprueba las dependencias con otros módulos.
- Presenta una propuesta y espera mi aprobación antes de implementar.

## 4. Durante la implementación

- Respeta la arquitectura y las convenciones existentes.
- Implementa únicamente lo aprobado y realiza los cambios que consideres necesarios.
- Actualiza la documentación cuando se confirme un cambio funcional.
- No marques una funcionalidad como terminada sin comprobarla.
- de preferencia usa componentes propios de src/components/common, especialmente DataTableGenerico, SelectGenerico y FilaExpandibleGenerica, CardGenerico, GrupoBotonesAccion.
- Cuando implementes inputs, valida los datos usando las funciones de src/utils/validaciones.
- para los mensajes de alerta, error, warning, etc usa los componentes de coreui.
- no uses mensajes nativos del navegador (window.alert, window.confirm, window.prompt, etc) reemplazalos por componentes interactivos nativos de CoreUI (<CModal>, <CAlert>, <CButton>)

## 5. Al finalizar cada tarea

- Ejecuta las pruebas que sean posibles.
- Indica qué se implementó y qué falta verificar.
- Actualiza los archivos Markdown afectados.
- Enumera los archivos de código y documentación modificados(incluye fecha y hora).
- Registra errores, dudas y tareas pendientes.
- si modificas archivos .sql, muestra solo el procedimeinto afectado para poder ejecutarlo en supabase e incluye el comando adecuado para eliminar y/o actualizar el procedimeinto.

## 6. Continuidad del proyecto

- Al comenzar una sesión, consulta el estado del proyecto y la documentación del módulo.
- Distingue entre lo planificado, lo implementado y lo probado.
- Si el código contradice la documentación, identifica la diferencia y consúltame antes de asumir cuál es la correcta.

## Al finalizar cada módulo o funcionalidad, documenta la solución real implementada.

1. Resume el objetivo y el alcance del módulo.
2. Registra las reglas de negocio acordadas.
3. Documenta las casuísticas identificadas, incluidas las excepciones y los casos límite.
4. Explica cómo se resolvió cada casuística y qué validaciones aplica el sistema.
5. Identifica los cambios relevantes en frontend, backend y base de datos.
6. Registra las decisiones técnicas o funcionales importantes y por qué se eligieron.
7. Compara el plan de implementación con lo que realmente se desarrolló e indica las diferencias relevantes.
8. Incluye las pruebas realizadas y sus resultados; no afirmes que una prueba pasó si no se ejecutó.
9. Identifica modulos, funcionalidades, limitaciones, dudas pendientes.
10. Actualiza el documento Markdown del módulo y los índices relacionados, evitando duplicar información, incluye la fecha.

No inventes decisiones ni casuísticas. Si una regla no está definida, consúltamela. Prioriza explicar cómo funciona el módulo y por qué se resolvió de esa manera, para que podamos mantenerlo o ampliarlo en el futuro.
