# ¿Tomaste la pasti? — MVP de recordatorio

**Fecha:** 2026-12-20
**Repo:** https://github.com/martinferrarese/tomaste-la-pasti (público)

## Objetivo

Una PWA compartida por dos personas para registrar la toma diaria de una pastilla anticonceptiva (blister de 28: 24 activas + 4 placebo, se toman todas, sin pausa entre blisters) y recibir notificaciones push si no se anotó.

En el MVP solo se registra si **se tomó o no cada día**. La app no sabe nada del blister todavía (ver Fase 2).

## Alcance del MVP

1. Marcar como tomada la pastilla de hoy.
2. Deshacer la marca (en caso de error), con confirmación.
3. Si ayer no tiene toma, marcarla con "La tomó ayer, me olvidé de anotar". Solo ayer, no días más viejos.
4. Login con Google, restringido a una lista de emails permitidos.
5. Notificación push de **recordatorio** a la hora configurada (default 23:00) si hoy no hay toma.
6. Notificación push de **atrasado**, más insistente, a la hora configurada (default 09:00) si ayer no hay toma.
7. Configurar ambas horas desde la app.
8. Activar las notificaciones en el dispositivo actual y mandar una notificación de prueba.

Destinatario del push en el MVP: solo el dispositivo de Martín (Android). El modelo ya guarda las suscripciones por usuario, así que sumar el dispositivo de ella (iOS ≥ 16.4, con la PWA agregada a la pantalla de inicio) no requiere cambios de modelo.

### Fuera de alcance (Fase 2)

- Vista de blister (grilla de 28, número de pastilla del día, activa o placebo).
- Configurar un blister nuevo al terminar el anterior.
- Notificación de "empieza blister nuevo", calculada a partir de las tomas.
- Historial completo y edición de días anteriores a ayer.
- Notificaciones para ella / por usuario.
- Modo offline.

El modelo de datos (una fila por día tomado, con su fecha) permite calcular todo lo de la Fase 2 sin migrar datos.

## Stack

- **Next.js** (App Router, TypeScript) desplegado en **Vercel** (plan gratis). Sirve la PWA y los endpoints.
- **Supabase** (plan gratis):
  - **Auth** con proveedor Google.
  - **Postgres** para los datos.
  - **pg_cron + pg_net** para llamar cada 5 minutos al endpoint de recordatorios. El cron de Vercel gratis solo permite una ejecución por día, por eso el programador vive en Supabase.
- **web-push** (Node) para enviar las notificaciones con claves VAPID.
- **Vitest** para tests.

Riesgo conocido: Supabase gratis pausa proyectos tras una semana sin actividad. Se espera que la actividad del cron lo evite. Hay que verificarlo durante la primera semana de uso.

## Arquitectura

```
[PWA Next.js en Vercel] ──login──> [Supabase Auth (Google)]
        │
        ├── lee/escribe (server-side) ──> [Supabase Postgres]
        │                                        │
        │                               pg_cron cada 5 min
        │                                        │ POST + header CRON_SECRET
        └── /api/cron/recordatorios <────────────┘
                 │
                 └── web-push ──> [dispositivos suscriptos]
```

- **Zona horaria fija:** `America/Argentina/Buenos_Aires`. "Hoy" y "ayer" siempre se calculan en esa zona.
- Todo acceso a datos pasa por el servidor de Next.js con la clave de servicio de Supabase. El navegador no accede a las tablas.

## Modelo de datos

Todas las tablas tienen RLS activado **sin políticas** (la clave pública no puede leer ni escribir).

### `tomas`
| Campo | Tipo | Notas |
|---|---|---|
| `id` | uuid PK | |
| `fecha` | date, **unique** | Día de la toma (zona AR). |
| `marcada_at` | timestamptz | Momento en que se marcó. |

Deshacer = borrar la fila.

### `configuracion`
Una sola fila.
| Campo | Tipo | Default |
|---|---|---|
| `id` | int PK | `1` (con check `id = 1`) |
| `hora_recordatorio` | time | `23:00` |
| `hora_atrasado` | time | `09:00` |
| `inicio_uso` | date | Fecha (zona AR) en que se creó la fila. |

### `push_suscripciones`
| Campo | Tipo | Notas |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid | Dueño del dispositivo. |
| `endpoint` | text, **unique** | |
| `p256dh` | text | |
| `auth` | text | |
| `creada_at` | timestamptz | |

### `notificaciones_enviadas`
| Campo | Tipo | Notas |
|---|---|---|
| `tipo` | text | `recordatorio` o `atrasado`. |
| `fecha_objetivo` | date | El día al que se refiere. |
| `enviada_at` | timestamptz | |

PK compuesta `(tipo, fecha_objetivo)`. Garantiza que cada aviso se manda una sola vez.

## Lógica de notificaciones

El endpoint `POST /api/cron/recordatorios` exige el header `Authorization: Bearer <CRON_SECRET>`. Si falta o no coincide, responde 401.

El núcleo es una función pura:

```ts
evaluarNotificaciones(entrada: {
  ahora: Date;                     // instante actual
  config: { horaRecordatorio: string; horaAtrasado: string; inicioUso: string }; // "HH:MM", "YYYY-MM-DD"
  hayTomaHoy: boolean;
  hayTomaAyer: boolean;
  enviadas: { tipo: 'recordatorio' | 'atrasado'; fechaObjetivo: string }[];
}): { tipo: 'recordatorio' | 'atrasado'; fechaObjetivo: string }[]
```

Con `hoy`, `ayer` y `horaActual` calculados en zona AR:

- **Recordatorio:** se incluye si `horaActual >= horaRecordatorio` **y** `!hayTomaHoy` **y** no existe `(recordatorio, hoy)` en `enviadas`.
- **Atrasado:** se incluye si `horaActual >= horaAtrasado` **y** `!hayTomaAyer` **y** `ayer >= inicioUso` **y** no existe `(atrasado, ayer)` en `enviadas`.

Las comparaciones son "ya pasó la hora", no "es exactamente la hora": si un cron se demora, el siguiente lo manda igual. El recordatorio se puede recuperar hasta las 23:59 y el atrasado durante todo el día siguiente.

Si se cambia una hora a un valor que ya pasó hoy, el aviso sale en el próximo cron.

### Envío

Por cada notificación a mandar:
1. Si no hay suscripciones, no se envía ni se registra nada.
2. Se envía a todas las suscripciones con `web-push`.
3. Si una suscripción responde 404 o 410, se borra.
4. Si al menos un envío fue exitoso, se inserta en `notificaciones_enviadas`. Si todos fallaron por otro motivo, se loguea y no se registra, así el próximo cron reintenta.

### Textos

- **Recordatorio:** título "💊 ¿Tomaste la pasti?", cuerpo "Todavía no está anotada la de hoy."
- **Atrasado:** título "🚨 ¡Ayer no se anotó la pastilla!", cuerpo "Fijate si se tomó y anotala." Con `requireInteraction: true` y un patrón de vibración largo.
- **Prueba:** título "🔔 Prueba", cuerpo "Las notificaciones funcionan."

Tocar cualquier notificación abre o enfoca la app en `/`.

## Pantallas

Pensadas primero para el celular, con un tono rosa similar al del blister.

### Login (`/login`)
- Título "¿Tomaste la pasti?" y botón "Entrar con Google".
- Si el email no está en `ALLOWED_EMAILS`, cierra la sesión y muestra "Esta cuenta no tiene acceso".

### Principal (`/`)
- Encabezado con el título y un acceso a configuración (⚙️).
- Fecha de hoy en español (ej. "Sábado 20 de diciembre").
- **Hoy:**
  - Sin toma: botón grande "Marcar como tomada".
  - Con toma: "✅ Tomada", hora en que se marcó, botón "Deshacer" con confirmación. No se registra quién marcó.
- **Ayer** (solo si `ayer >= inicioUso`):
  - Sin toma: aviso "⚠️ Ayer no se anotó" y botón "La tomó ayer, me olvidé de anotar".
  - Con toma: "Ayer: ✅ Tomada" y botón "Deshacer" con confirmación.

### Configuración (`/configuracion`)
- Selectores de hora para "Recordatorio" y "Aviso de atrasado", con botón Guardar.
- Botón "Activar notificaciones en este dispositivo": pide el permiso y guarda la suscripción.
- Estado: "Notificaciones activas en este dispositivo ✅" o "No activadas".
- Botón "Enviar notificación de prueba": envía al instante a las suscripciones del usuario actual.

## Endpoints (todos requieren sesión válida con email permitido, salvo el cron)

| Método y ruta | Qué hace |
|---|---|
| `GET /api/estado` | Devuelve hoy, ayer, tomas de ambos días e `inicioUso`. |
| `POST /api/tomas` | Body `{ dia: 'hoy' \| 'ayer' }`. Inserta la toma; si ya existe, responde OK sin duplicar. |
| `DELETE /api/tomas` | Body `{ dia: 'hoy' \| 'ayer' }`. Borra la toma; si no existe, responde OK. |
| `GET /api/configuracion` | Devuelve las horas. |
| `PUT /api/configuracion` | Actualiza las horas (validadas como `HH:MM`). |
| `POST /api/push/suscripcion` | Guarda la suscripción del dispositivo (upsert por `endpoint`). |
| `POST /api/push/prueba` | Envía la notificación de prueba a las suscripciones del usuario. |
| `POST /api/cron/recordatorios` | Requiere `CRON_SECRET`. Evalúa y envía. |

El cliente solo puede marcar `hoy` o `ayer`: la fecha concreta la calcula el servidor.

## Seguridad

- Middleware de Next.js: toda página y endpoint, salvo `/login`, el callback de auth y `/api/cron/*`, requiere sesión con email en `ALLOWED_EMAILS` (lista separada por comas, comparada en minúsculas).
- `/api/cron/*` solo acepta el `CRON_SECRET`.
- Ningún secreto en el repo; se incluye `.env.example`.

### Variables de entorno

| Variable | Uso |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública (solo para el flujo de login). |
| `SUPABASE_SERVICE_ROLE_KEY` | Acceso a datos desde el servidor. |
| `ALLOWED_EMAILS` | Emails permitidos, separados por comas. |
| `CRON_SECRET` | Secreto que envía pg_cron. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Clave pública VAPID (la usa el navegador al suscribirse). |
| `VAPID_PRIVATE_KEY` | Clave privada VAPID. |
| `VAPID_SUBJECT` | `mailto:` de contacto para el servicio de push. |

## Manejo de errores

- Marcar y deshacer son idempotentes.
- Si una operación falla en el cliente, se muestra "No se pudo guardar, probá de nuevo" y la pantalla vuelve a leer el estado real.
- Errores de envío de push: según la sección "Envío".

## Testing

TDD con Vitest.

- **Fechas (zona AR):** `hoy`, `ayer` y `horaActual`, incluido el caso de las 22:00 en Argentina cuando en UTC ya es la 01:00 del día siguiente.
- **`evaluarNotificaciones`:** antes y después de cada hora; con y sin toma; ya enviada y sin enviar; `ayer < inicioUso`; ambas a la vez.
- **Endpoints**, con el acceso a datos simulado:
  - el cron sin secreto da 401 y con secreto envía lo que corresponde;
  - marcar dos veces no duplica y deshacer dos veces no falla;
  - la configuración rechaza horas inválidas.
- **Envío:** borra la suscripción en 404/410, no registra si todo falló, registra si al menos uno salió bien.
- **Sin tests end-to-end en el MVP.** Verificación manual en el Android real:
  1. Instalar la PWA.
  2. Activar notificaciones y enviar una de prueba.
  3. Configurar el recordatorio unos minutos más tarde y confirmar que llegue.
  4. Marcar la toma, repetir el paso 3 y confirmar que **no** llegue.

## Configuración manual (la hace el usuario, guiado)

1. Crear un proyecto en Supabase y aplicar las migraciones.
2. Crear un cliente OAuth en Google Cloud Console y activar el proveedor Google en Supabase.
3. Crear un proyecto en Vercel conectado al repo y cargar las variables de entorno.
4. Generar las claves VAPID (`npx web-push generate-vapid-keys`) y cargarlas en Vercel.
5. Programar el job de pg_cron con la URL de Vercel y el `CRON_SECRET`.
