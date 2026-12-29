# Vista de blister: diseño

Fecha: 2026-12-29. Continúa a [2026-12-20-mvp-recordatorio-design.md](2026-12-20-mvp-recordatorio-design.md).

## Objetivo

Que la pantalla principal sea el blister: 28 pastillas dibujadas como en el envase, que se marcan tocándolas. Al terminar, se puede empezar uno nuevo.

## Alcance

1. Blister de 28 pastillas en la pantalla principal, en reemplazo de las tarjetas de hoy y de ayer.
2. Marcar y desmarcar tocando la pastilla de hoy o la de ayer.
3. Empezar un blister nuevo cuando termina el actual.

### Fuera de alcance

- Aviso push de que empieza un blister nuevo.
- Ver blisters anteriores.
- Editar días anteriores a ayer.
- Corregir desde la app la fecha de inicio de un blister ya creado.
- Cambios en los recordatorios.

## Reglas

- Cada pastilla tiene un día fijo: la número `n` corresponde a `inicio + (n - 1)` días. Un olvido no corre a las siguientes.
- La pastilla olvidada se toma al día siguiente junto con la otra, y se anota tocando la de ayer.
- La app muestra lo anotado. No da indicaciones médicas.

## Pantalla principal

### Disposición

Grilla de 7 columnas, como el envase:

- Tira con los días de la semana. La primera columna es el día de la semana de la fecha de inicio.
- Filas 1 a 3: pastillas 1 a 21, rosas.
- Fila 4: pastillas 22, 23 y 24, rosas, en las columnas 1 a 3.
- Fila 5: el nombre "fucsia" en las columnas 1 a 3, y las pastillas 25 a 28, blancas, en las columnas 4 a 7.
- Cada pastilla lleva su número. Flechas o líneas muestran el recorrido entre filas.

Arriba va la fecha de hoy. Debajo del blister, "Termina el sábado 3 de abril".

Las fechas de este documento son inventadas: el repo es público.

### Estados de una pastilla

Se calculan en este orden:

| Estado | Condición | Aspecto |
|---|---|---|
| `tomada` | Hay toma en su fecha | Hueco vacío con tilde |
| `sin-anotar` | Sin toma y fecha anterior a hoy | Rosa o blanca, con "!" |
| `pendiente` | Sin toma y fecha de hoy o futura | Rosa o blanca |

La pastilla de hoy lleva además un borde oscuro, esté tomada o no.

### Interacción

- Hoy y ayer: al tocarlas se marcan o desmarcan, sin confirmación.
- Las demás no son botones: ni las futuras ni las anteriores a ayer.
- Mientras se guarda, las pastillas quedan deshabilitadas.
- Si falla, aparece "No se pudo guardar, probá de nuevo." y se recarga el estado real.
- Cada pastilla tiene un texto accesible con número, fecha y estado.

### Mensajes

- Ayer sin anotar y dentro del blister visible: "Ayer no se anotó la 16. Tocala para anotarla."
- Ayer sin anotar y perteneciente al blister anterior: "Ayer no se anotó la 28." con el botón **"Anotar la 28 de ayer"**.

## Blister nuevo

### Qué blister se muestra

El de inicio más reciente que no sea posterior a hoy. Si el 3/4 se crea uno que empieza el 4/4, el 3/4 se sigue viendo el actual.

### Cuándo se ofrece

Aparece **"Empezar blister nuevo"** si no hay ningún blister con inicio posterior al visible, y además se cumple una de estas:

- la pastilla 28 del visible está tomada;
- la fecha de la 28 ya pasó.

Si ya hay uno creado a futuro, en su lugar se lee "El próximo empieza el domingo 4 de abril".

Si no existe ningún blister, la pantalla muestra solo el formulario para empezar uno, con la fecha de hoy propuesta.

### Fecha de inicio

- Se propone el día siguiente a la 28 y se puede cambiar.
- No puede ser anterior al día siguiente a la 28 del último blister.
- No puede ser posterior a hoy + 7 días.
- Puede ser pasada. Los días anteriores a ayer sin toma quedan "sin anotar".

### Consecuencias aceptadas

- Terminado un blister, no hay dónde anotar la toma de hoy hasta crear el nuevo.
- Si quedan días libres entre dos blisters, los recordatorios llegan igual.

## Datos

Tabla `blisters`, en la migración `0002_blisters.sql`:

| Campo | Tipo |
|---|---|
| `id` | uuid, clave primaria |
| `inicio` | date, única |
| `creado_at` | timestamptz |

RLS activado sin políticas y permisos explícitos para `service_role`, como las demás tablas. `tomas` no cambia.

### Carga inicial

El blister actual y sus tomas previas se cargan directo en la base, **fuera del repo**, porque es público y son datos de salud.

## Servidor

- `src/lib/dominio/blister.ts`: funciones puras que, con el inicio, las tomas y la fecha de hoy, devuelven la tira de días, las 28 pastillas (número, fecha, color, estado, si es hoy, si se puede tocar) y la fecha de fin. También eligen el blister visible y validan un inicio nuevo.
- `Repositorio`: se agregan `blisters()`, `crearBlister(inicio)` y `tomasEntre(desde, hasta)`.
- `GET /api/estado`: suma el blister visible, el próximo si existe, si se ofrece empezar uno nuevo y la fecha propuesta.
- `POST /api/blisters` con `{ inicio }`: crea el blister y devuelve el estado. Responde 400 si la fecha es inválida y 401 sin sesión. Repetir el mismo pedido no duplica ni da error.
- `POST` y `DELETE /api/tomas`: reciben `{ fecha }` en lugar de `{ dia }`, y responden 400 si la fecha no es la de hoy ni la de ayer. Así, si la app quedó abierta desde antes de medianoche, se anota la pastilla que se tocó y no la del día siguiente.
- La pantalla recarga el estado al volver a primer plano, para no mostrar el día anterior.

## Tests

- Numeración, fechas y colores de las 28 pastillas, incluido el cruce de año.
- Tira de días con inicio en domingo y en otro día.
- Estados y qué pastillas se pueden tocar.
- Elección del blister visible antes, durante y después del cambio.
- Cuándo se ofrece el nuevo, fecha propuesta y validación de límites.
- Ayer perteneciente al blister anterior.
- Crear dos veces el mismo blister.
- Anotar por fecha: se acepta hoy y ayer, se rechaza el resto.

La pantalla se comprueba a mano en el celular.

## Puesta en producción

1. Correr `0002_blisters.sql` en Supabase.
2. Hacer la carga inicial.
3. Publicar el código. El orden importa: el código nuevo necesita la tabla.
