### **Arqueo de caja**

¿Cómo se entera el administrador? Actualmente, el solo hecho de que la fila en arqueo_caja tenga una diferencia distinta a 0.00, ya es un registro permanente de auditoría (que no se puede borrar según nuestras reglas de negocio).
Para que el Administrador reciba una notificación "activa", en un entorno de producción real haríamos una de estas dos cosas (podemos implementar la que prefieras):
Opción A (Dashboard pasivo): El panel del administrador hace un SELECT buscando todas las aperturas del día donde diferencia != 0 y las pinta en rojo brillante apenas entra al sistema.
Luego, con Supabase Realtime, el sistema hace sonar una campanita o muestra un Toast en la pantalla del administrador al instante en que el cajero guarda el arqueo.

### codigo de autorizacion

Actualicé el SP sp_aperturar_caja para que reciba el parámetro opcional p_codigo_supervisor.
Si p_diferencia != 0, el backend valida que el PIN se haya enviado. (Por ahora, he quemado el PIN genérico de pruebas: '1234' para que puedas probarlo de inmediato, pero dejé el comentario para enlazarlo después a tu futura tabla de Roles y Permisos de Empleados).
Si el PIN no es '1234', Supabase cancela la transacción entera y devuelve un error amigable a la pantalla.

### los ticket se debe crear varias versiones

Recepcion, entrega, caja
al pagar con "Desde Asociado"
usaurio : operador
manda mensaje: no tiene permisos para pagar con esta cuenta corporativa
