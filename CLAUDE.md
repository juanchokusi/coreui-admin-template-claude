# CLAUDE.md

Este archivo orienta a Claude Code (claude.ai/code) al trabajar con el código de este repositorio.

## Idioma

- Responde siempre en español, incluyendo explicaciones, planes y preguntas.
- Escribe los comentarios del código y los mensajes de commit en español.
- Mantén en inglés los nombres de variables, funciones y componentes.

## Qué es este proyecto

Una SPA de panel administrativo en React (basada en CoreUI Free React Admin Template) para un negocio **multiempresa** que opera **Remesas/Giros** nacionales, un **Agente Bancario multibanco** (corresponsalía), **Control de Caja** (turnos de caja), facturación (comprobantes SUNAT) y Recursos Humanos. La interfaz, los documentos y la conversación con el usuario están en español.

Operaciones principales:

- **Agente Bancario:** depósitos, retiros, transferencias y recaudación de servicios públicos/privados.
- **Remesas:** registro de envíos, liquidación/pago de giros en ventanilla, cancelaciones y emisión de comprobantes.
- **Control de Caja:** apertura de turno, arqueos periódicos, cuadre ciego y cierre de caja diario.

## Comandos

```bash
npm start            # servidor de desarrollo Vite en http://localhost:3000
npm run build        # build de producción en build/
npm run serve        # previsualiza el build de producción
npm run lint         # eslint (flat config, eslint.config.mjs); un solo archivo: npx eslint src/views/caja/GestionCaja.jsx
npm run format       # prettier sobre src/**/*.{js,jsx}
```

No hay framework de pruebas. Los archivos `scratch/*.cjs` son scripts de Node ad hoc que leen `.env` y llaman RPCs de Supabase contra la **base de datos real** (p. ej. `node scratch/test_fase4.cjs`); ejecútalos solo de forma deliberada.

Prettier: sin punto y coma, comillas simples, indentación de 2 espacios.

## Arquitectura

**Backend = funciones almacenadas de Postgres en Supabase, no tablas.** El frontend casi nunca consulta tablas directamente. Los archivos `src/services/*Service.js` envuelven llamadas `supabase.rpc('sp_…' | 'fn_…', { p_token, … })` (cliente en `src/services/supabase.js`, variables de entorno `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`). Cada RPC recibe `p_token` (un token de sesión propio de tipo UUID, no Supabase Auth) y resuelve empleado/sucursal/empresa en el servidor mediante `fn_validar_token`. El aislamiento multiempresa por `id_empresa` y las validaciones de negocio se aplican dentro de las funciones SQL.

**Fuente de verdad del SQL:** `src/database/crud_<modulo>.sql` contiene la versión vigente de las funciones de cada módulo (`CREATE OR REPLACE FUNCTION …`); los `schema_*.sql` contienen el DDL de las tablas. `src/database/old/` es histórico de migraciones y semillas: no lo edites. El usuario aplica el SQL manualmente en el editor SQL de Supabase; `supabase/migrations/` solo tiene unas pocas migraciones. Al modificar una función, entrega al usuario solo la función afectada más el `DROP FUNCTION` que haga falta (un cambio de firma obliga a eliminar la sobrecarga anterior).

**Sesión:** `src/hooks/useSession.js` guarda la sesión en `sessionStorage` (`session_token`, `session_id_empresa`, `session_id_sucursal`, `session_rol`, …) y emite el evento de ventana `sessionUpdated`. Flujo de ingreso: Login (elegir empresa) → `/select-branch` → verificación de caja (redirige a apertura / cajas / dashboard). `ProtectedRoute` exige token y sucursal. Redux (`src/store.js`) es un único reducer `set` que guarda layout/tema más `cajaActiva`, `empleadoActivo` y `token`.

**Rutas y menú:** `src/routes.js` exporta `publicRoutes` y `protectedRoutes` (carga perezosa, renderizadas por `AppContent` dentro de `DefaultLayout`, con HashRouter). El sidebar **se construye desde la base de datos**: `AppSidebar` carga las opciones de menú por rol con `authService.getMenuPorToken` (cacheadas en `sessionStorage.session_raw_menu`) y se administran en la pantalla MenuAdmin; no existe `_nav.js`. Una página nueva necesita una ruta en `routes.js` y una opción de menú en la BD.

**Vistas:** `src/views/<dominio>/` (remesas, caja, agentes, cuentas, clientes, facturacion, rh, admin, …), con las piezas propias de cada pantalla en una subcarpeta `componentes/`. Los tickets y comprobantes son PDFs generados con `@react-pdf/renderer` (`src/components/common/tickets/`).

## Reglas de negocio estrictas

- **Precisión monetaria:** prohibida la aritmética de punto flotante sin protección en JavaScript. Todos los cálculos conservan 2 decimales (`numeric(12,2)` en BD) con conversión numérica explícita.
- **Trazabilidad e inmutabilidad:** prohibido el borrado físico (`DELETE`) de transacciones. Toda anulación genera un contra-asiento o un cambio de estado con auditoría obligatoria (usuario, caja, fecha y hora, número de operación y motivo).
- **Multidivisa:** soporte estricto de Soles (PEN) y Dólares (USD), registrando el tipo de cambio pactado en el instante exacto de la operación.
- **Multiempresa:** aislamiento por naturaleza; cada empresa tiene sus propias sucursales, cajas, empleados, productos, servicios, etc. Toda consulta o función debe limitarse al `id_empresa` de la sesión.

## Convenciones de UI y código

- Usa solo CoreUI React 5 (`@coreui/react`, `@coreui/icons-react`) y Bootstrap 5; nada de Tailwind ni otras librerías de UI. Componentes funcionales con Hooks.
- Reutiliza los componentes de `src/components/common/`: `CardGenerico`, `DataTableGenerico` (envuelve react-data-table-component e incluye exportación CSV), `SelectGenerico` (react-select), `FilaExpandibleGenerica`, `GrupoBotonesAccion`, `ModalAutorizacionPin`, `AutoDismissAlert`.
- Valida las entradas con las funciones de `src/utils/validaciones.js`. Los inputs numéricos usan `type="number"` con `step`/`min`, y el formato se valida también en el backend.
- Nunca uses diálogos del navegador (`window.alert`, `confirm`, `prompt`); para confirmaciones, alertas, errores y advertencias usa `CModal`, `CAlert` y `CButton` de CoreUI.
- Colores con las variables CSS de CoreUI (`--cui-primary`, `--cui-success`, …) y utilidades de Bootstrap; el modo claro/oscuro se maneja con `useColorModes`. Estilos globales en `src/scss/style.scss` y `src/scss/_custom.scss`. Fechas con `date-fns`; gráficos con Chart.js vía `@coreui/react-chartjs`.
- La navegación respeta los roles del usuario (Admin, Supervisor, Operador) definidos en la BD.

## Forma de trabajar

**General**

- Trabaja de forma incremental, módulo por módulo.
- No reescribas ni reorganices código que no sea necesario modificar.
- Pregunta por las reglas de negocio, permisos, validaciones y flujos no definidos; haz las preguntas de una en una cuando la respuesta pueda cambiar el diseño o el funcionamiento.
- No inventes requisitos ni presentes decisiones pendientes como definitivas.

**Al comenzar una sesión**

- Consulta el estado del proyecto (`docs/ESTADO_PROYECTO.md`) y la documentación del módulo.
- Distingue entre lo planificado, lo implementado y lo probado.
- Si el código contradice la documentación, identifica la diferencia y consulta antes de asumir cuál es la correcta.

**Antes de programar**

- Identifica el objetivo y el alcance; analiza las reglas de negocio y el flujo de trabajo.
- Identifica los cambios necesarios en frontend, backend y base de datos, y las dependencias con otros módulos.
- Presenta una propuesta y espera la aprobación del usuario antes de implementar.

**Durante la implementación**

- Respeta la arquitectura y las convenciones existentes; implementa únicamente lo aprobado.
- Actualiza la documentación cuando se confirme un cambio funcional.
- No marques una funcionalidad como terminada sin comprobarla.

**Al finalizar cada tarea**

- Ejecuta las pruebas que sean posibles (como mínimo `npm run lint` sobre los archivos tocados).
- Indica qué se implementó y qué falta verificar.
- Enumera los archivos de código y documentación modificados, con fecha y hora.
- Registra errores, dudas y tareas pendientes.
- Si modificas archivos `.sql`, muestra solo el procedimiento afectado para ejecutarlo en Supabase, con el comando adecuado para eliminarlo y/o actualizarlo (`DROP FUNCTION …` / `CREATE OR REPLACE FUNCTION …`).

## Continuidad entre oficina y casa (`docs/sesiones/`)

El usuario trabaja en dos equipos (oficina y casa) y sincroniza por GitHub (remoto `claude`, rama `main`). La memoria local de Claude no viaja entre equipos: la continuidad vive en el repositorio.

- **Al iniciar una sesión:** ejecuta `git pull`, lee `docs/sesiones/ESTADO_ACTUAL.md` y la última entrada de `docs/sesiones/BITACORA.md`, y resume al usuario la última tarea completada, lo que quedó en curso, el SQL pendiente de ejecutar en Supabase y el próximo paso. Espera su confirmación antes de continuar.
- **Al cerrar una sesión** (cuando el usuario diga que termina en oficina o en casa):
  1. Reemplaza `ESTADO_ACTUAL.md` (fecha, hora y equipo; última tarea completada; tarea en curso con archivos y punto exacto; SQL pendiente de ejecutar en Supabase; próximo paso; dudas y bloqueos).
  2. Agrega una entrada al inicio de `BITACORA.md` (cambios, decisiones, SQL ejecutado o pendiente, punto de partida).
  3. Actualiza los documentos de `docs/` afectados.
  4. Haz commit de todo (incluido el trabajo a medias) y `git push`, y confirma al usuario que quedó subido.

## Documentación funcional (`docs/`)

- `ESTADO_PROYECTO.md`: avance real del proyecto.
- `MODULOS.md`: módulos y su estado.
- `REGLAS_NEGOCIO.md`: reglas generales, codificadas `RN-XXX-NN`.
- `docs/modulos/<modulo>.md`: un documento por módulo trabajado.

Registra cada avance de forma incremental, con fecha y hora en cada adición.

Al finalizar un módulo o funcionalidad, documenta la solución realmente implementada en el documento del módulo:

1. Objetivo y alcance.
2. Reglas de negocio acordadas.
3. Casuísticas identificadas, incluidas excepciones y casos límite.
4. Cómo se resolvió cada casuística y qué validaciones aplica el sistema.
5. Cambios relevantes en frontend, backend y base de datos.
6. Decisiones técnicas o funcionales importantes y por qué se eligieron.
7. Comparación entre el plan de implementación y lo desarrollado, con las diferencias relevantes.
8. Pruebas realizadas y sus resultados; nunca afirmes que una prueba pasó si no se ejecutó.
9. Limitaciones y dudas pendientes.
10. Actualización de los índices relacionados, sin duplicar información, con la fecha.

No inventes decisiones ni casuísticas: si una regla no está definida, consúltala. Prioriza explicar cómo funciona el módulo y por qué se resolvió así, para poder mantenerlo o ampliarlo en el futuro.
