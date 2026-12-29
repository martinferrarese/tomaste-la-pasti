# Avisos de blister nuevo: diseño

Fecha: 2026-12-29. Continúa a [2026-12-29-vista-blister-design.md](2026-12-29-vista-blister-design.md).

Las fechas de este documento son inventadas: el repo es público.

## Objetivo

Que no falte la caja siguiente ni quede sin crear el blister nuevo en la app, porque sin él no hay dónde anotar las tomas.

## Alcance

1. Aviso push 7 días antes de que empiece el blister nuevo, para conseguir la caja.
2. Aviso push el día que empieza.

### Fuera de alcance

- Hora propia para estos avisos.
- Registrar en la app que la caja ya está comprada.
- Repetir el aviso si no se crea el blister.
- Cambios en las pantallas y en los avisos actuales.

## Reglas

Los dos se envían desde `horaAtrasado` (por defecto 9:00), solo durante el día que les corresponde y una vez por día y tipo. "Visible" y "próximo" son los que devuelve `elegirBlisters`.

| Tipo | Día en que corresponde | Título | Cuerpo |
|---|---|---|---|
| `caja` | `inicio + 21` del visible (el día de la pastilla 22) | 📦 En una semana empieza el blister nuevo | ¿Ya tienen la caja? |
| `blister-nuevo`, ya creado | El `inicio` del visible | 🌸 Hoy empieza el blister nuevo | Ya está listo para anotar. |
| `blister-nuevo`, sin crear | El día siguiente a la 28 del visible, si no hay próximo | 🌸 Hoy toca blister nuevo | Crealo en la app para poder anotar. |

Ejemplo: si el blister termina el sábado 3 de abril, `caja` llega el domingo 28 de marzo y `blister-nuevo` el domingo 4 de abril.

Ninguno es insistente. Al tocarlos se abre la app, como los demás.

### Casos borde

- **El nuevo se creó con una fecha posterior a la propuesta:** el día propuesto no se avisa. El aviso llega el día del inicio real.
- **Se avisó "sin crear" y lo crean ese mismo día:** no llega otro, porque los dos textos comparten tipo.
- **No lo crean ese día:** no se repite. Los avisos de `recordatorio` y `atrasado` siguen llegando, porque no hay tomas anotadas.
- **Lo crean con fecha de hoy, pasada la hora y sin aviso previo:** llega "Hoy empieza el blister nuevo" a los pocos minutos. Se acepta.
- **La 28 quedó sin anotar:** el día que empieza el nuevo llegan `atrasado` y `blister-nuevo`, por separado.
- **No hay ningún blister:** no se envía ninguno de los dos.
- **El envío falla o no hay dispositivos:** no se registra y el cron reintenta durante ese día, como hoy.

## Datos

Migración `0003_avisos_blister.sql`: amplía el check de `notificaciones_enviadas.tipo` para aceptar también `caja` y `blister-nuevo`. No cambia ninguna tabla más ni toca filas.

En los dos tipos nuevos, `fecha_objetivo` es el día del envío.

## Servidor

- `src/lib/dominio/tipos.ts`: `TipoNotificacion` suma `caja` y `blister-nuevo`.
- `src/lib/dominio/notificaciones.ts`: `evaluarNotificaciones` recibe además los inicios de los blisters y aplica las reglas de arriba.
- `src/lib/push/mensajes.ts`: los textos nuevos, con dos variantes para `blister-nuevo`.
- `src/lib/casos/recordatorios.ts`: lee los inicios con `iniciosDeBlisters()` y elige la variante según si el visible empieza hoy.

El cron, el endpoint, el envío y el service worker no cambian.

## Tests

- `caja`: llega el día de la 22, no el anterior ni el siguiente, y no antes de la hora.
- `blister-nuevo`: con el blister creado, sin crear, y creado con fecha posterior.
- Texto correcto en cada variante.
- No se repiten en el mismo día, tampoco si el blister se crea después del aviso.
- Sin blisters no se envía nada.
- Cruce de año.
- Convivencia con `atrasado` el mismo día.
- Los avisos actuales siguen igual.

## Puesta en producción

1. Correr `0003_avisos_blister.sql` en Supabase.
2. Publicar el código.

El orden importa: sin la migración, el aviso se envía pero no se puede registrar, y el cron lo repetiría cada 5 minutos.
