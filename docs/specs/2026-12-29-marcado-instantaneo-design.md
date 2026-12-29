# Marcado instantáneo: diseño

Fecha: 2026-12-29. Continúa a [2026-12-29-vista-blister-design.md](2026-12-29-vista-blister-design.md).

## Problema

Al tocar una pastilla, la pantalla no cambia hasta que el servidor responde. Cada toque hace cinco viajes seguidos a Supabase: dos para verificar la sesión (proxy y endpoint), uno para guardar y dos para releer el blister. Además, la app corre en Virginia (`iad1`) y la base está en Oregón (`us-west-2`).

Medido en producción el 2026-12-29, en mediana: 620 ms un pedido con una sola tanda de consultas a la base, 212 ms el mismo pedido sin consultarla.

## Objetivo

Que la pastilla cambie en el momento de tocarla, y que guardar y abrir la app tarden menos.

### Fuera de alcance

- Anotar sin conexión.
- Pantalla de carga al marcar.
- Crear un blister de forma instantánea: sigue esperando la respuesta.
- Cambios en los avisos.

## Pantalla

Lo que se ve es el último estado del servidor con los toques sin confirmar aplicados encima.

- Al tocar hoy o ayer, cambian en el momento la pastilla y el mensaje "Ayer no se anotó". También con el botón "Anotar la 28 de ayer".
- Las pastillas no se deshabilitan mientras se guarda.
- Si queda algo sin confirmar después de 1 segundo, aparece "Guardando…", en un lugar reservado para que nada se mueva.
- "Empezar blister nuevo" aparece o desaparece con la respuesta del servidor. Mientras haya un toque sin confirmar, su botón está deshabilitado.

### Toques seguidos

- Los pedidos salen de a uno, en orden, también si son de fechas distintas. Así una respuesta vieja no puede pisar a una más nueva.
- Si se vuelve a tocar durante el pedido, al terminar se envía solo el último estado elegido, si difiere del que se acaba de guardar.
- Una respuesta intermedia no pisa lo que se ve. Tampoco una recarga que empezó antes de guardar.

### Errores

- **Falla de red, error del servidor o 15 segundos sin respuesta:** se descarta el toque de esa fecha, aparece "No se pudo guardar, probá de nuevo." y se recarga el estado real.
- **400 (cambió el día):** igual, con el mensaje del servidor.
- **401:** se va a `/login`.
- **La app se cierra después de tocar:** el pedido sigue en curso (`keepalive`). Un segundo toque que todavía esperaba su turno se pierde.

## Servidor

- **Sesión:** `proxy.ts` y `usuarioPermitido` usan `getClaims()` en lugar de `getUser()`. Verifica la firma del token con la clave pública del proyecto (ES256), que queda en memoria, y renueva la sesión si venció. La lista de emails se sigue controlando en cada pedido.
- **Guardar:** la escritura y la lectura de los inicios van en paralelo. Las tomas se leen después de que las dos terminan. Quedan dos viajes en lugar de cinco.
- **Región:** `vercel.json` con `"regions": ["pdx1"]`, Oregón, junto a la base. `docs/setup.md` indica que las dos regiones tienen que coincidir.

**Consecuencia aceptada:** una sesión revocada desde Supabase sigue sirviendo hasta que vence su token, por defecto una hora. Quitar un email de la lista tiene efecto al volver a publicar, como hoy.

## Código

- `src/lib/casos/estado-optimista.ts`: función pura que aplica los toques sin confirmar a un `Estado`.
- `src/lib/casos/guardado.ts`: cola de toques, sin React. Recibe la función que envía y avisa los cambios.
- `src/app/usar-estado.ts`: hook que une las dos piezas con la red. `page.tsx`, `blister.tsx` y `nuevo-blister.tsx` solo dibujan.
- `src/lib/casos/tomas.ts` y `src/app/api/tomas/route.ts`: guardar y leer en paralelo.

## Tests

- Marcar y desmarcar hoy y ayer sobre un `Estado`, incluidos el mensaje de ayer y la 28 del blister anterior.
- Toques seguidos: un pedido a la vez, se envía el último estado, no se envía nada si coincide con lo guardado.
- Una falla descarta el toque y avisa.
- Hoy y ayer tocadas a la vez: se guardan las dos, en orden, y si falla una la otra se conserva.
- La respuesta al guardar incluye la toma recién guardada.

## Comprobación

- Repetir la medición del cron después de publicar y compararla con 620 ms.
- El usuario prueba en su Android: marcar, desmarcar, tocar rápido varias veces y tocar en modo avión.
- El ingreso con Google sigue funcionando y sin sesión los endpoints responden 401.
