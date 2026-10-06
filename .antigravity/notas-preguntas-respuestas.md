¡Hola! He revisado el context_log.md, el nuevo esquema en schema_remesas.sql y las funciones actuales en funciones_remesas.sql.

Para implementar el ítem "4. Cabecera Enriquecida para Reversos y Multi-divisa (remesas)" con total certeza y respetando las estrictas reglas de negocio (inmutabilidad, precisión monetaria, multi-divisa), tengo algunas preguntas clave sobre la lógica operativa antes de elaborar el Plan:

1. Sobre el proceso de "Reversos" (Bounces) y Contra-asientos
   El log indica que "al rebotar una transferencia, no hacemos DELETE. El SP deberá insertar un contra-asiento de INGRESO..."

A. ¿Crearemos un nuevo Procedimiento Almacenado (ej. sp_reversar_remesa) exclusivo para esta acción, o adaptaremos un SP existente?
B. Cuando insertemos el contra-asiento de INGRESO, ¿a qué tabla de movimientos afectará? ¿Se decide dinámicamente basándonos en el campo origen_pago que tuvo la remesa (ej: si salió de agente, devuelve a transacciones_agente; si fue caja, devuelve a movimientos_caja), o el reverso siempre impactará en un módulo específico?
C. ¿Qué ID o nombre de tipo_transaccion asociaremos a este contra-asiento por reverso? 2. Sobre el momento de registro (Multi-divisa y Otros Gastos)
La tabla remesas ahora tiene moneda_pago, tipo_cambio, otros_gastos y origen_pago.

A. ¿Estos campos se deben definir desde el momento en que se crea/registra la remesa en la sucursal origen (modificando sp_guardar_remesa), o estos datos recién se capturan y guardan en el momento de pagar/entregar la remesa al beneficiario en el destino?
B. Respecto a otros_gastos (tarifas extras de bancos/plazas): ¿Este gasto se le suma al Remitente al momento del envío, o se le descuenta al Beneficiario del monto total a recibir?
C. Para el tipo_cambio (registrado con precisión NUMERIC(10,4)), ¿El frontend nos enviará la tasa pactada exacta en el request, o el SP debe leerla de alguna tabla de configuración diaria en la Base de Datos? 3. Sobre la Liquidación y Pagos
A. En el archivo actual, no vi a simple vista el SP que se encarga de cambiar el estado de la remesa a COBRADA y asentar la salida de dinero (algo como sp_pagar_remesa). ¿Ya existe este SP y debo modificarlo, o debemos crearlo desde cero para manejar el origen_pago y generar los movimientos contables en Caja / Agente / Cuenta Empresa?
Una vez que aclaremos estos puntos, estaré listo para armar el plan de implementación paso a paso, comenzando por los SPs en PostgreSQL. ¡Quedo atento a tus respuestas!
===========================================================================
Dado que vas a implementar los cambios en el Frontend desde otra computadora, aquí tienes los puntos críticos que debes tener en cuenta para garantizar que todo funcione a la perfección, respetando la arquitectura y las reglas estrictas de negocio del proyecto:

1. Sincronización del Entorno y Backend (Supabase)
   Las Funciones de BD deben existir primero: Antes de probar cualquier cambio en el frontend, asegúrate de haber ejecutado los scripts SQL (Fase 1 del plan) en tu proyecto de Supabase. El frontend fallará si intenta invocar a sp_pagar_remesa o sp_reversar_remesa y estas no existen.
   Tipos de Datos (PostgreSQL vs JS): Recuerda que tipo_cambio es NUMERIC(10,4) y los montos son NUMERIC(12,2). Asegúrate de que desde React se envíen como números válidos o strings numéricos bien formateados.
2. Manejo Estricto de la Precisión Monetaria (Regla de Negocio)
   PROHIBIDO el punto flotante desprotegido: En los formularios, al calcular Monto + Comisión + Otros Gastos o al aplicar el Tipo de Cambio, debes proteger el cálculo.
   Utiliza las funciones centralizadas de utils/ (si las tienes) o aplica coerción explícita: parseFloat((monto + comision + otrosGastos).toFixed(2)). Nunca confíes ciegamente en 0.1 + 0.2 de JavaScript.
3. Componentes Clave que vas a modificar
   Identifica y ubica estos componentes en la otra computadora:

A. Componente de Creación de Remesas (views/remesas/EnviarRemesa.jsx o similar):

Inputs Nuevos: Deberás agregar selectores/inputs para moneda_pago (PEN/USD), tipo_cambio (visible o habilitado solo si las monedas difieren) y otros_gastos.
Validaciones: otros_gastos no puede ser negativo.
B. Componente de Tabla / Lista de Remesas del Día:

Tendrás que leer los nuevos campos devueltos por sp_listar_remesas_dia para mostrarlos en la UI (ej. un badge con el origen del pago).
Botón "Reversar Pago": Solo debe renderizarse si la fila tiene estado === 'COBRADA'.
Modal de Reverso: Necesitarás un modal de CoreUI (CModal) o SweetAlert que obligue al usuario a escribir un motivo textual (el campo será enviado a sp_reversar_remesa).
C. Modal / Vista de Pago de Remesa:

Deberás crear un selector para Origen de Pago (Caja Física, Yape/Agente, Cuenta Corporativa).
Dato crucial: Dependiendo de lo que seleccione el operador, deberás enviar el ID correcto al backend. Si selecciona "Caja", debes enviar el ID de la caja abierta; si es "Agente", el ID del turno de agente. 4. Dependencias del Estado Global (Redux)
Para la Liquidación (pago de la remesa), el frontend necesita saber en qué caja está trabajando el operador actual.
Asegúrate de extraer correctamente desde Redux (usando useSelector) la caja activa / turno activo, para que el p_id_caja o p_id_turno_agente que le envíes al SP sp_pagar_remesa sea el correcto y no genere errores de llave foránea.
Lleva contigo el archivo execution_plan.md (o súbelo al repo temporalmente) para ir marcando los checkboxes desde allá. ¡Éxitos con la implementación! Si en la otra máquina necesitas apoyo con la escritura de los componentes de React o los SPs, avísame.
=================================================
