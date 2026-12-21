# MVP de recordatorio "¿Tomaste la pasti?": plan de implementación

> **Para workers agénticos:** SUB-SKILL REQUERIDO: usar executing-plans (modo subagente o inline, el que mejor aplique). Los pasos usan checkbox (`- [ ]`). **Proyecto personal:** cada tarea termina con su propio commit en `main`. No hay Jira ni Confluence.

**Objetivo:** una PWA para dos personas que registra la toma diaria de la pastilla y manda push a Android si no se anotó.

**Spec:** `docs/specs/2026-12-20-mvp-recordatorio-design.md`

**Arquitectura:**
- Next.js 16 (App Router) en Vercel sirve la PWA y los endpoints.
- Supabase aporta el login con Google, Postgres y `pg_cron`, que cada 5 minutos llama a `/api/cron/recordatorios`.
- La lógica vive en funciones puras y en casos de uso que reciben un `Repositorio` (interfaz). Los route handlers son adaptadores finos.

**Stack:**
- TypeScript, Next.js 16.
- `@supabase/ssr` 0.12 y `@supabase/supabase-js` 2.
- `web-push` 3.6.7. La 4.x es ESM y no tiene tipos, por eso se fija la 3.
- Vitest.

**Notas de Next 16:**
- `middleware.ts` ahora se llama `proxy.ts` y exporta `function proxy`.
- Los `params` de las rutas son `Promise`.
- El proxy solo hace chequeos optimistas: cada endpoint vuelve a validar al usuario.

**Estilo de commit:** `{tipo}: {descripción en español}`, con trailer `Assisted-by: Claude Code`. Tipos: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`.

---

## Mapa de archivos

| Archivo | Responsabilidad |
|---|---|
| `src/lib/dominio/tipos.ts` | Tipos compartidos (`Toma`, `Configuracion`, `Notificacion`, `SuscripcionPush`, `Dia`). |
| `src/lib/dominio/fechas.ts` | Hoy, ayer y hora en zona AR; validación y formato de horas y fechas. |
| `src/lib/dominio/notificaciones.ts` | `evaluarNotificaciones`, la función pura que decide qué avisos mandar. |
| `src/lib/acceso.ts` | `emailPermitido` y `autorizarCron`. |
| `src/lib/repositorio.ts` | Interfaz `Repositorio`. |
| `src/lib/repositorio-supabase.ts` | Implementación de `Repositorio` con Supabase (clave de servicio). |
| `src/lib/casos/tomas.ts` | `obtenerEstado`, `marcarToma`, `desmarcarToma`, `parsearDia`. |
| `src/lib/casos/configuracion.ts` | `validarHoras`. |
| `src/lib/casos/push.ts` | `parsearSuscripcion`, `enviarPrueba`. |
| `src/lib/casos/recordatorios.ts` | `procesarRecordatorios`, lo que ejecuta el cron. |
| `src/lib/push/mensajes.ts` | Textos de las notificaciones. |
| `src/lib/push/enviar.ts` | `enviarATodas`: envío y limpieza de suscripciones muertas. |
| `src/lib/push/web-push.ts` | Adaptador de la librería `web-push`. |
| `src/lib/push/cliente.ts` | Navegador: activar notificaciones y leer la suscripción actual. |
| `src/lib/supabase/servidor.ts` | Cliente Supabase con cookies, para server components y route handlers. |
| `src/lib/supabase/navegador.ts` | Cliente Supabase del navegador, para el login. |
| `src/lib/supabase/admin.ts` | Cliente Supabase con clave de servicio. |
| `src/lib/auth.ts` | `usuarioPermitido()` y la respuesta 401. |
| `src/test/repo-en-memoria.ts` | `Repositorio` falso para tests. |
| `src/proxy.ts` | Refresca la sesión y redirige a `/login` si no hay usuario permitido. |
| `src/app/login/page.tsx`, `src/app/login/boton-login.tsx` | Pantalla de login. |
| `src/app/auth/callback/route.ts` | Cierre del flujo OAuth. |
| `src/app/api/**/route.ts` | Endpoints de la spec. |
| `src/app/page.tsx` | Pantalla principal (Hoy / Ayer). |
| `src/app/configuracion/page.tsx` | Pantalla de configuración. |
| `src/app/manifest.ts`, `src/app/icono/[tamano]/route.tsx`, `public/sw.js`, `src/app/registrar-sw.tsx` | PWA. |
| `supabase/migrations/0001_inicial.sql` | Esquema. |
| `docs/setup.md` | Guía de configuración manual (Supabase, Google, Vercel, VAPID, cron). |

---

### Tarea 1: Scaffolding de Next.js y Vitest

**Archivos:**
- Crear: proyecto Next.js en la raíz del repo.
- Crear: `vitest.config.ts`, `.env.example`.
- Modificar: `package.json` (scripts), `.gitignore`.

- [ ] **Paso 1: Generar el proyecto**

Correr en la raíz del repo:
```bash
npx create-next-app@16 . --ts --app --src-dir --eslint --no-tailwind --import-alias "@/*" --use-npm --yes
```
Esperado: se crean `package.json`, `src/app/` y los demás archivos sin tocar `docs/`. Si se queja por la carpeta `docs/`, moverla temporalmente con `mv docs /tmp/pasti-docs`, generar, y devolverla con `mv /tmp/pasti-docs docs`.

- [ ] **Paso 2: Instalar dependencias**

```bash
npm i @supabase/ssr@0.12 @supabase/supabase-js@2 web-push@3.6.7
npm i -D vitest @types/web-push
```

- [ ] **Paso 3: Configurar Vitest**

Crear `vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
```

En `package.json`, dentro de `"scripts"`, agregar:
```json
"test": "vitest run",
"test:watch": "vitest",
"typecheck": "tsc --noEmit"
```

- [ ] **Paso 4: Variables de entorno de ejemplo**

Crear `.env.example`:
```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ALLOWED_EMAILS=persona1@gmail.com,persona2@gmail.com
CRON_SECRET=
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:tu-email@ejemplo.com
```

Verificar que `.gitignore` tenga `.env*` y agregar la excepción `!.env.example` debajo.

- [ ] **Paso 5: Limpiar el ejemplo de create-next-app**

Reemplazar `src/app/page.tsx` por:
```tsx
export default function Hoy() {
  return <main>¿Tomaste la pasti?</main>;
}
```
Borrar `src/app/page.module.css` y los SVG de ejemplo en `public/` (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`). Vaciar `src/app/globals.css` (queda en blanco).

- [ ] **Paso 6: Verificar**

```bash
npm run build && npm test -- --passWithNoTests
```
Esperado: el build termina OK y Vitest reporta "No test files found" sin error.

- [ ] **Paso 7: Commit**

```bash
git add -A && git commit -m "chore: scaffolding de Next.js con Vitest

Assisted-by: Claude Code"
```

---

### Tarea 2: Tipos y fechas en zona Argentina

**Archivos:**
- Crear: `src/lib/dominio/tipos.ts`, `src/lib/dominio/fechas.ts`
- Test: `src/lib/dominio/fechas.test.ts`

- [ ] **Paso 1: Crear los tipos**

`src/lib/dominio/tipos.ts`:
```ts
export type Dia = 'hoy' | 'ayer';

export type TipoNotificacion = 'recordatorio' | 'atrasado';

export interface Notificacion {
  tipo: TipoNotificacion;
  fechaObjetivo: string; // YYYY-MM-DD
}

export interface Configuracion {
  horaRecordatorio: string; // HH:MM
  horaAtrasado: string; // HH:MM
  inicioUso: string; // YYYY-MM-DD
}

export interface Toma {
  fecha: string; // YYYY-MM-DD
  marcadaAt: string; // ISO
}

export interface SuscripcionPush {
  endpoint: string;
  p256dh: string;
  auth: string;
}
```

- [ ] **Paso 2: Escribir los tests que fallan**

`src/lib/dominio/fechas.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import {
  ayerEnZona,
  diaAnterior,
  esHoraValida,
  formatearFechaLarga,
  formatearHora,
  horaEnZona,
  hoyEnZona,
  normalizarHora,
} from './fechas';

describe('fechas en zona Argentina', () => {
  it('a las 22:30 en Argentina ya es el día siguiente en UTC, pero hoy sigue siendo el día argentino', () => {
    const ahora = new Date('2026-12-21T01:30:00Z');
    expect(hoyEnZona(ahora)).toBe('2026-12-20');
    expect(horaEnZona(ahora)).toBe('22:30');
  });

  it('pasada la medianoche argentina cambia el día', () => {
    const ahora = new Date('2026-12-21T03:05:00Z');
    expect(hoyEnZona(ahora)).toBe('2026-12-21');
    expect(horaEnZona(ahora)).toBe('00:05');
  });

  it('ayer es el día anterior al día argentino', () => {
    expect(ayerEnZona(new Date('2026-12-21T01:30:00Z'))).toBe('2026-12-19');
  });

  it('diaAnterior cruza meses y años', () => {
    expect(diaAnterior('2027-01-01')).toBe('2026-12-31');
    expect(diaAnterior('2027-03-01')).toBe('2027-02-28');
  });
});

describe('horas', () => {
  it('valida HH:MM de 24 horas', () => {
    expect(esHoraValida('23:00')).toBe(true);
    expect(esHoraValida('09:05')).toBe(true);
    expect(esHoraValida('00:00')).toBe(true);
    expect(esHoraValida('24:00')).toBe(false);
    expect(esHoraValida('9:00')).toBe(false);
    expect(esHoraValida('12:60')).toBe(false);
    expect(esHoraValida('')).toBe(false);
  });

  it('normaliza el formato time de Postgres', () => {
    expect(normalizarHora('23:00:00')).toBe('23:00');
    expect(normalizarHora('09:30')).toBe('09:30');
  });
});

describe('formatos para pantalla', () => {
  it('formatea la fecha larga en español con mayúscula inicial', () => {
    expect(formatearFechaLarga('2026-12-20')).toBe('Domingo 20 de diciembre');
  });

  it('formatea la hora de un instante en zona Argentina', () => {
    expect(formatearHora('2026-12-21T02:12:00Z')).toBe('23:12');
  });
});
```

- [ ] **Paso 3: Correr y verificar que falla**

Correr: `npm test -- fechas`
Esperado: FAIL, no se puede resolver `./fechas`.

- [ ] **Paso 4: Implementar**

`src/lib/dominio/fechas.ts`:
```ts
export const ZONA = 'America/Argentina/Buenos_Aires';

const formatoPartes = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function partesEnZona(ahora: Date) {
  const p = Object.fromEntries(
    formatoPartes.formatToParts(ahora).map((x) => [x.type, x.value]),
  );
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

export function hoyEnZona(ahora: Date): string {
  return partesEnZona(ahora).fecha;
}

export function horaEnZona(ahora: Date): string {
  return partesEnZona(ahora).hora;
}

export function diaAnterior(fecha: string): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function ayerEnZona(ahora: Date): string {
  return diaAnterior(hoyEnZona(ahora));
}

export function esHoraValida(hora: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hora);
}

export function normalizarHora(hora: string): string {
  return hora.slice(0, 5);
}

const formatoFechaLarga = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

export function formatearFechaLarga(fecha: string): string {
  const p = Object.fromEntries(
    formatoFechaLarga
      .formatToParts(new Date(`${fecha}T12:00:00Z`))
      .map((x) => [x.type, x.value]),
  );
  const dia = p.weekday.charAt(0).toUpperCase() + p.weekday.slice(1);
  return `${dia} ${p.day} de ${p.month}`;
}

export function formatearHora(instanteIso: string): string {
  return horaEnZona(new Date(instanteIso));
}
```

- [ ] **Paso 5: Correr y verificar que pasa**

Correr: `npm test -- fechas`
Esperado: PASS (8 tests).

- [ ] **Paso 6: Commit**

```bash
git add -A && git commit -m "feat: fechas y horas en zona Argentina

Assisted-by: Claude Code"
```

---

### Tarea 3: Regla de notificaciones (función pura)

**Archivos:**
- Crear: `src/lib/dominio/notificaciones.ts`
- Test: `src/lib/dominio/notificaciones.test.ts`

- [ ] **Paso 1: Escribir los tests que fallan**

`src/lib/dominio/notificaciones.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { evaluarNotificaciones, type EntradaEvaluacion } from './notificaciones';

// 2026-12-20 en Argentina (UTC-3). Helper: hora local AR → Date.
const enAR = (fecha: string, hora: string) => new Date(`${fecha}T${hora}:00-03:00`);

const base = (cambios: Partial<EntradaEvaluacion> = {}): EntradaEvaluacion => ({
  ahora: enAR('2026-12-20', '12:00'),
  config: { horaRecordatorio: '23:00', horaAtrasado: '09:00', inicioUso: '2026-12-01' },
  hayTomaHoy: false,
  hayTomaAyer: true,
  enviadas: [],
  ...cambios,
});

describe('recordatorio', () => {
  it('no se manda antes de la hora', () => {
    expect(evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '22:59') }))).toEqual([]);
  });

  it('se manda a partir de la hora si hoy no hay toma', () => {
    expect(evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '23:00') }))).toEqual([
      { tipo: 'recordatorio', fechaObjetivo: '2026-12-20' },
    ]);
  });

  it('se recupera si el cron se demoró', () => {
    expect(evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '23:47') }))).toEqual([
      { tipo: 'recordatorio', fechaObjetivo: '2026-12-20' },
    ]);
  });

  it('no se manda si hoy ya hay toma', () => {
    expect(
      evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '23:10'), hayTomaHoy: true })),
    ).toEqual([]);
  });

  it('no se manda dos veces el mismo día', () => {
    expect(
      evaluarNotificaciones(
        base({
          ahora: enAR('2026-12-20', '23:10'),
          enviadas: [{ tipo: 'recordatorio', fechaObjetivo: '2026-12-20' }],
        }),
      ),
    ).toEqual([]);
  });
});

describe('atrasado', () => {
  it('no se manda antes de la hora', () => {
    expect(
      evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '08:59'), hayTomaAyer: false })),
    ).toEqual([]);
  });

  it('se manda a partir de la hora si ayer no hay toma', () => {
    expect(
      evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '09:00'), hayTomaAyer: false })),
    ).toEqual([{ tipo: 'atrasado', fechaObjetivo: '2026-12-19' }]);
  });

  it('no se manda si ayer hay toma', () => {
    expect(evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '09:30') }))).toEqual([]);
  });

  it('no se manda dos veces por el mismo día', () => {
    expect(
      evaluarNotificaciones(
        base({
          ahora: enAR('2026-12-20', '10:00'),
          hayTomaAyer: false,
          enviadas: [{ tipo: 'atrasado', fechaObjetivo: '2026-12-19' }],
        }),
      ),
    ).toEqual([]);
  });

  it('no se manda si ayer es anterior al inicio de uso', () => {
    expect(
      evaluarNotificaciones(
        base({
          ahora: enAR('2026-12-20', '09:30'),
          hayTomaAyer: false,
          config: { horaRecordatorio: '23:00', horaAtrasado: '09:00', inicioUso: '2026-12-20' },
        }),
      ),
    ).toEqual([]);
  });

  it('se manda si ayer es justo el día de inicio de uso', () => {
    expect(
      evaluarNotificaciones(
        base({
          ahora: enAR('2026-12-20', '09:30'),
          hayTomaAyer: false,
          config: { horaRecordatorio: '23:00', horaAtrasado: '09:00', inicioUso: '2026-12-19' },
        }),
      ),
    ).toEqual([{ tipo: 'atrasado', fechaObjetivo: '2026-12-19' }]);
  });
});

describe('combinado', () => {
  it('puede devolver ambos avisos a la vez', () => {
    expect(
      evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '23:30'), hayTomaAyer: false })),
    ).toEqual([
      { tipo: 'recordatorio', fechaObjetivo: '2026-12-20' },
      { tipo: 'atrasado', fechaObjetivo: '2026-12-19' },
    ]);
  });

  it('usa el día argentino aunque en UTC ya sea mañana', () => {
    // 23:30 AR del 20 = 02:30 UTC del 21
    expect(
      evaluarNotificaciones(base({ ahora: new Date('2026-12-21T02:30:00Z') })),
    ).toEqual([{ tipo: 'recordatorio', fechaObjetivo: '2026-12-20' }]);
  });
});
```

- [ ] **Paso 2: Correr y verificar que falla**

Correr: `npm test -- notificaciones`
Esperado: FAIL, no se puede resolver `./notificaciones`.

- [ ] **Paso 3: Implementar**

`src/lib/dominio/notificaciones.ts`:
```ts
import { ayerEnZona, horaEnZona, hoyEnZona } from './fechas';
import type { Configuracion, Notificacion } from './tipos';

export interface EntradaEvaluacion {
  ahora: Date;
  config: Configuracion;
  hayTomaHoy: boolean;
  hayTomaAyer: boolean;
  enviadas: Notificacion[];
}

export function evaluarNotificaciones(entrada: EntradaEvaluacion): Notificacion[] {
  const { ahora, config, hayTomaHoy, hayTomaAyer, enviadas } = entrada;
  const hoy = hoyEnZona(ahora);
  const ayer = ayerEnZona(ahora);
  const hora = horaEnZona(ahora);

  const yaEnviada = (n: Notificacion) =>
    enviadas.some((e) => e.tipo === n.tipo && e.fechaObjetivo === n.fechaObjetivo);

  const resultado: Notificacion[] = [];

  const recordatorio: Notificacion = { tipo: 'recordatorio', fechaObjetivo: hoy };
  if (hora >= config.horaRecordatorio && !hayTomaHoy && !yaEnviada(recordatorio)) {
    resultado.push(recordatorio);
  }

  const atrasado: Notificacion = { tipo: 'atrasado', fechaObjetivo: ayer };
  if (
    hora >= config.horaAtrasado &&
    !hayTomaAyer &&
    ayer >= config.inicioUso &&
    !yaEnviada(atrasado)
  ) {
    resultado.push(atrasado);
  }

  return resultado;
}
```

- [ ] **Paso 4: Correr y verificar que pasa**

Correr: `npm test -- notificaciones`
Esperado: PASS (13 tests).

- [ ] **Paso 5: Commit**

```bash
git add -A && git commit -m "feat: regla de evaluación de notificaciones

Assisted-by: Claude Code"
```

---

### Tarea 4: Control de acceso

**Archivos:**
- Crear: `src/lib/acceso.ts`
- Test: `src/lib/acceso.test.ts`

- [ ] **Paso 1: Escribir los tests que fallan**

`src/lib/acceso.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { autorizarCron, emailPermitido } from './acceso';

describe('emailPermitido', () => {
  const lista = 'Uno@Gmail.com, dos@gmail.com';

  it('acepta emails de la lista sin importar mayúsculas ni espacios', () => {
    expect(emailPermitido('uno@gmail.com', lista)).toBe(true);
    expect(emailPermitido('DOS@gmail.com', lista)).toBe(true);
  });

  it('rechaza emails fuera de la lista', () => {
    expect(emailPermitido('tres@gmail.com', lista)).toBe(false);
  });

  it('rechaza si falta el email o la lista', () => {
    expect(emailPermitido(undefined, lista)).toBe(false);
    expect(emailPermitido('uno@gmail.com', undefined)).toBe(false);
    expect(emailPermitido('uno@gmail.com', '')).toBe(false);
  });
});

describe('autorizarCron', () => {
  it('acepta el header Bearer con el secreto correcto', () => {
    expect(autorizarCron('Bearer s3cr3to', 's3cr3to')).toBe(true);
  });

  it('rechaza header ausente, incorrecto o secreto sin configurar', () => {
    expect(autorizarCron(null, 's3cr3to')).toBe(false);
    expect(autorizarCron('Bearer otro', 's3cr3to')).toBe(false);
    expect(autorizarCron('s3cr3to', 's3cr3to')).toBe(false);
    expect(autorizarCron('Bearer ', undefined)).toBe(false);
    expect(autorizarCron('Bearer ', '')).toBe(false);
  });
});
```

- [ ] **Paso 2: Correr y verificar que falla**

Correr: `npm test -- acceso`
Esperado: FAIL, no se puede resolver `./acceso`.

- [ ] **Paso 3: Implementar**

`src/lib/acceso.ts`:
```ts
export function emailPermitido(
  email: string | null | undefined,
  lista: string | undefined,
): boolean {
  if (!email || !lista) return false;
  const permitidos = lista
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return permitidos.includes(email.trim().toLowerCase());
}

export function autorizarCron(header: string | null, secreto: string | undefined): boolean {
  if (!secreto || !header) return false;
  return header === `Bearer ${secreto}`;
}
```

- [ ] **Paso 4: Correr y verificar que pasa**

Correr: `npm test -- acceso`
Esperado: PASS (5 tests).

- [ ] **Paso 5: Commit**

```bash
git add -A && git commit -m "feat: control de acceso por email y secreto del cron

Assisted-by: Claude Code"
```

---

### Tarea 5: Repositorio y casos de uso de tomas y configuración

**Archivos:**
- Crear: `src/lib/repositorio.ts`, `src/test/repo-en-memoria.ts`, `src/lib/casos/tomas.ts`, `src/lib/casos/configuracion.ts`
- Test: `src/lib/casos/tomas.test.ts`, `src/lib/casos/configuracion.test.ts`

- [ ] **Paso 1: Definir la interfaz**

`src/lib/repositorio.ts`:
```ts
import type {
  Configuracion,
  Notificacion,
  SuscripcionPush,
  Toma,
} from './dominio/tipos';

export interface Repositorio {
  tomasDe(fechas: string[]): Promise<Toma[]>;
  /** Idempotente: si ya existe la toma de esa fecha, no hace nada. */
  insertarToma(fecha: string, ahora: Date): Promise<void>;
  /** Idempotente: si no existe, no hace nada. */
  borrarToma(fecha: string): Promise<void>;
  obtenerConfiguracion(): Promise<Configuracion>;
  actualizarHoras(horas: Pick<Configuracion, 'horaRecordatorio' | 'horaAtrasado'>): Promise<void>;
  /** Upsert por endpoint. */
  guardarSuscripcion(userId: string, suscripcion: SuscripcionPush): Promise<void>;
  /** Sin userId devuelve todas. */
  suscripciones(userId?: string): Promise<SuscripcionPush[]>;
  borrarSuscripcion(endpoint: string): Promise<void>;
  notificacionesEnviadas(fechas: string[]): Promise<Notificacion[]>;
  /** Idempotente por (tipo, fechaObjetivo). */
  registrarEnviada(notificacion: Notificacion, ahora: Date): Promise<void>;
}
```

- [ ] **Paso 2: Crear el repositorio en memoria para tests**

`src/test/repo-en-memoria.ts`:
```ts
import type {
  Configuracion,
  Notificacion,
  SuscripcionPush,
  Toma,
} from '@/lib/dominio/tipos';
import type { Repositorio } from '@/lib/repositorio';

export class RepoEnMemoria implements Repositorio {
  tomas = new Map<string, Toma>();
  config: Configuracion = {
    horaRecordatorio: '23:00',
    horaAtrasado: '09:00',
    inicioUso: '2026-12-01',
  };
  subs: { userId: string; suscripcion: SuscripcionPush }[] = [];
  enviadas: Notificacion[] = [];

  async tomasDe(fechas: string[]) {
    return fechas.flatMap((f) => {
      const t = this.tomas.get(f);
      return t ? [t] : [];
    });
  }

  async insertarToma(fecha: string, ahora: Date) {
    if (!this.tomas.has(fecha)) this.tomas.set(fecha, { fecha, marcadaAt: ahora.toISOString() });
  }

  async borrarToma(fecha: string) {
    this.tomas.delete(fecha);
  }

  async obtenerConfiguracion() {
    return { ...this.config };
  }

  async actualizarHoras(horas: Pick<Configuracion, 'horaRecordatorio' | 'horaAtrasado'>) {
    this.config = { ...this.config, ...horas };
  }

  async guardarSuscripcion(userId: string, suscripcion: SuscripcionPush) {
    this.subs = this.subs.filter((s) => s.suscripcion.endpoint !== suscripcion.endpoint);
    this.subs.push({ userId, suscripcion });
  }

  async suscripciones(userId?: string) {
    return this.subs.filter((s) => !userId || s.userId === userId).map((s) => s.suscripcion);
  }

  async borrarSuscripcion(endpoint: string) {
    this.subs = this.subs.filter((s) => s.suscripcion.endpoint !== endpoint);
  }

  async notificacionesEnviadas(fechas: string[]) {
    return this.enviadas.filter((n) => fechas.includes(n.fechaObjetivo));
  }

  async registrarEnviada(n: Notificacion) {
    const existe = this.enviadas.some(
      (e) => e.tipo === n.tipo && e.fechaObjetivo === n.fechaObjetivo,
    );
    if (!existe) this.enviadas.push(n);
  }
}
```

- [ ] **Paso 3: Escribir los tests de tomas que fallan**

`src/lib/casos/tomas.test.ts`:
```ts
import { beforeEach, describe, expect, it } from 'vitest';
import { RepoEnMemoria } from '@/test/repo-en-memoria';
import { desmarcarToma, marcarToma, obtenerEstado, parsearDia } from './tomas';

// 20:00 del 20/12 en Argentina
const ahora = new Date('2026-12-20T20:00:00-03:00');

describe('casos de tomas', () => {
  let repo: RepoEnMemoria;
  beforeEach(() => {
    repo = new RepoEnMemoria();
  });

  it('el estado inicial no tiene tomas y muestra ayer si es posterior al inicio de uso', async () => {
    expect(await obtenerEstado(repo, ahora)).toEqual({
      hoy: { fecha: '2026-12-20', toma: null },
      ayer: { fecha: '2026-12-19', toma: null, visible: true },
    });
  });

  it('oculta ayer si es anterior al inicio de uso', async () => {
    repo.config.inicioUso = '2026-12-20';
    const estado = await obtenerEstado(repo, ahora);
    expect(estado.ayer.visible).toBe(false);
  });

  it('marcar hoy guarda la toma con la fecha argentina', async () => {
    await marcarToma(repo, 'hoy', ahora);
    const estado = await obtenerEstado(repo, ahora);
    expect(estado.hoy.toma).toEqual({ fecha: '2026-12-20', marcadaAt: ahora.toISOString() });
  });

  it('marcar ayer guarda la toma del día anterior', async () => {
    await marcarToma(repo, 'ayer', ahora);
    expect((await obtenerEstado(repo, ahora)).ayer.toma?.fecha).toBe('2026-12-19');
  });

  it('marcar dos veces no duplica ni cambia la hora original', async () => {
    await marcarToma(repo, 'hoy', ahora);
    await marcarToma(repo, 'hoy', new Date('2026-12-20T21:00:00-03:00'));
    expect(repo.tomas.size).toBe(1);
    expect(repo.tomas.get('2026-12-20')?.marcadaAt).toBe(ahora.toISOString());
  });

  it('desmarcar borra la toma y desmarcar dos veces no falla', async () => {
    await marcarToma(repo, 'hoy', ahora);
    await desmarcarToma(repo, 'hoy', ahora);
    await desmarcarToma(repo, 'hoy', ahora);
    expect((await obtenerEstado(repo, ahora)).hoy.toma).toBeNull();
  });
});

describe('parsearDia', () => {
  it('acepta solo hoy y ayer', () => {
    expect(parsearDia('hoy')).toBe('hoy');
    expect(parsearDia('ayer')).toBe('ayer');
    expect(parsearDia('2026-12-01')).toBeNull();
    expect(parsearDia(undefined)).toBeNull();
  });
});
```

- [ ] **Paso 4: Correr y verificar que falla**

Correr: `npm test -- casos/tomas`
Esperado: FAIL, no se puede resolver `./tomas`.

- [ ] **Paso 5: Implementar tomas**

`src/lib/casos/tomas.ts`:
```ts
import { ayerEnZona, hoyEnZona } from '@/lib/dominio/fechas';
import type { Dia, Toma } from '@/lib/dominio/tipos';
import type { Repositorio } from '@/lib/repositorio';

export interface Estado {
  hoy: { fecha: string; toma: Toma | null };
  ayer: { fecha: string; toma: Toma | null; visible: boolean };
}

export function parsearDia(valor: unknown): Dia | null {
  return valor === 'hoy' || valor === 'ayer' ? valor : null;
}

function fechaDeDia(dia: Dia, ahora: Date): string {
  return dia === 'hoy' ? hoyEnZona(ahora) : ayerEnZona(ahora);
}

export async function obtenerEstado(repo: Repositorio, ahora: Date): Promise<Estado> {
  const hoy = hoyEnZona(ahora);
  const ayer = ayerEnZona(ahora);
  const [tomas, config] = await Promise.all([
    repo.tomasDe([hoy, ayer]),
    repo.obtenerConfiguracion(),
  ]);
  const buscar = (fecha: string) => tomas.find((t) => t.fecha === fecha) ?? null;
  return {
    hoy: { fecha: hoy, toma: buscar(hoy) },
    ayer: { fecha: ayer, toma: buscar(ayer), visible: ayer >= config.inicioUso },
  };
}

export async function marcarToma(repo: Repositorio, dia: Dia, ahora: Date): Promise<void> {
  await repo.insertarToma(fechaDeDia(dia, ahora), ahora);
}

export async function desmarcarToma(repo: Repositorio, dia: Dia, ahora: Date): Promise<void> {
  await repo.borrarToma(fechaDeDia(dia, ahora));
}
```

- [ ] **Paso 6: Correr y verificar que pasa**

Correr: `npm test -- casos/tomas`
Esperado: PASS (7 tests).

- [ ] **Paso 7: Escribir el test de configuración que falla**

`src/lib/casos/configuracion.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { validarHoras } from './configuracion';

describe('validarHoras', () => {
  it('acepta dos horas válidas', () => {
    expect(validarHoras({ horaRecordatorio: '22:30', horaAtrasado: '08:00' })).toEqual({
      ok: true,
      horas: { horaRecordatorio: '22:30', horaAtrasado: '08:00' },
    });
  });

  it('rechaza horas inválidas, faltantes o un body que no es objeto', () => {
    const error = { ok: false, error: 'Las horas deben tener formato HH:MM' };
    expect(validarHoras({ horaRecordatorio: '25:00', horaAtrasado: '08:00' })).toEqual(error);
    expect(validarHoras({ horaRecordatorio: '22:00' })).toEqual(error);
    expect(validarHoras(null)).toEqual(error);
    expect(validarHoras('22:00')).toEqual(error);
  });
});
```

- [ ] **Paso 8: Correr y verificar que falla**

Correr: `npm test -- configuracion`
Esperado: FAIL, no se puede resolver `./configuracion`.

- [ ] **Paso 9: Implementar**

`src/lib/casos/configuracion.ts`:
```ts
import { esHoraValida } from '@/lib/dominio/fechas';
import type { Configuracion } from '@/lib/dominio/tipos';

type Horas = Pick<Configuracion, 'horaRecordatorio' | 'horaAtrasado'>;

export type ResultadoHoras = { ok: true; horas: Horas } | { ok: false; error: string };

export function validarHoras(body: unknown): ResultadoHoras {
  const datos = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const { horaRecordatorio, horaAtrasado } = datos;
  if (
    typeof horaRecordatorio !== 'string' ||
    typeof horaAtrasado !== 'string' ||
    !esHoraValida(horaRecordatorio) ||
    !esHoraValida(horaAtrasado)
  ) {
    return { ok: false, error: 'Las horas deben tener formato HH:MM' };
  }
  return { ok: true, horas: { horaRecordatorio, horaAtrasado } };
}
```

- [ ] **Paso 10: Correr todo y verificar que pasa**

Correr: `npm test`
Esperado: PASS en todos los archivos.

- [ ] **Paso 11: Commit**

```bash
git add -A && git commit -m "feat: casos de uso de tomas y configuración

Assisted-by: Claude Code"
```

---

### Tarea 6: Envío de push y procesamiento del cron

**Archivos:**
- Crear: `src/lib/push/mensajes.ts`, `src/lib/push/enviar.ts`, `src/lib/casos/push.ts`, `src/lib/casos/recordatorios.ts`
- Test: `src/lib/push/enviar.test.ts`, `src/lib/casos/push.test.ts`, `src/lib/casos/recordatorios.test.ts`

- [ ] **Paso 1: Crear los mensajes**

`src/lib/push/mensajes.ts`:
```ts
import type { TipoNotificacion } from '@/lib/dominio/tipos';

export interface MensajePush {
  titulo: string;
  cuerpo: string;
  insistente: boolean;
}

export const MENSAJES: Record<TipoNotificacion | 'prueba', MensajePush> = {
  recordatorio: {
    titulo: '💊 ¿Tomaste la pasti?',
    cuerpo: 'Todavía no está anotada la de hoy.',
    insistente: false,
  },
  atrasado: {
    titulo: '🚨 ¡Ayer no se anotó la pastilla!',
    cuerpo: 'Fijate si se tomó y anotala.',
    insistente: true,
  },
  prueba: {
    titulo: '🔔 Prueba',
    cuerpo: 'Las notificaciones funcionan.',
    insistente: false,
  },
};
```

- [ ] **Paso 2: Escribir los tests de envío que fallan**

`src/lib/push/enviar.test.ts`:
```ts
import { describe, expect, it, vi } from 'vitest';
import type { SuscripcionPush } from '@/lib/dominio/tipos';
import { enviarATodas, type EnviarPush } from './enviar';
import { MENSAJES } from './mensajes';

const sub = (n: number): SuscripcionPush => ({ endpoint: `https://push/${n}`, p256dh: 'p', auth: 'a' });
const errorConStatus = (statusCode: number) => Object.assign(new Error('push'), { statusCode });

describe('enviarATodas', () => {
  it('envía el mensaje serializado a cada suscripción', async () => {
    const enviar = vi.fn<EnviarPush>().mockResolvedValue(undefined);
    const borrar = vi.fn();
    const r = await enviarATodas([sub(1), sub(2)], MENSAJES.prueba, enviar, borrar);
    expect(r).toEqual({ exitosos: 2, fallidos: 0 });
    expect(enviar).toHaveBeenCalledWith(sub(1), JSON.stringify(MENSAJES.prueba));
    expect(borrar).not.toHaveBeenCalled();
  });

  it('borra las suscripciones que responden 404 o 410', async () => {
    const enviar = vi
      .fn<EnviarPush>()
      .mockRejectedValueOnce(errorConStatus(410))
      .mockRejectedValueOnce(errorConStatus(404))
      .mockResolvedValueOnce(undefined);
    const borrar = vi.fn().mockResolvedValue(undefined);
    const r = await enviarATodas([sub(1), sub(2), sub(3)], MENSAJES.prueba, enviar, borrar);
    expect(r).toEqual({ exitosos: 1, fallidos: 2 });
    expect(borrar).toHaveBeenCalledWith('https://push/1');
    expect(borrar).toHaveBeenCalledWith('https://push/2');
  });

  it('no borra ante otros errores', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const enviar = vi.fn<EnviarPush>().mockRejectedValue(errorConStatus(500));
    const borrar = vi.fn();
    const r = await enviarATodas([sub(1)], MENSAJES.prueba, enviar, borrar);
    expect(r).toEqual({ exitosos: 0, fallidos: 1 });
    expect(borrar).not.toHaveBeenCalled();
  });
});
```

- [ ] **Paso 3: Correr y verificar que falla**

Correr: `npm test -- enviar`
Esperado: FAIL, no se puede resolver `./enviar`.

- [ ] **Paso 4: Implementar el envío**

`src/lib/push/enviar.ts`:
```ts
import type { SuscripcionPush } from '@/lib/dominio/tipos';
import type { MensajePush } from './mensajes';

export type EnviarPush = (suscripcion: SuscripcionPush, payload: string) => Promise<void>;

export async function enviarATodas(
  suscripciones: SuscripcionPush[],
  mensaje: MensajePush,
  enviar: EnviarPush,
  borrarSuscripcion: (endpoint: string) => Promise<void>,
): Promise<{ exitosos: number; fallidos: number }> {
  const payload = JSON.stringify(mensaje);
  let exitosos = 0;
  let fallidos = 0;
  for (const suscripcion of suscripciones) {
    try {
      await enviar(suscripcion, payload);
      exitosos++;
    } catch (error) {
      fallidos++;
      const statusCode = (error as { statusCode?: number }).statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await borrarSuscripcion(suscripcion.endpoint);
      } else {
        console.error('Falló el envío de push', statusCode, error);
      }
    }
  }
  return { exitosos, fallidos };
}
```

- [ ] **Paso 5: Correr y verificar que pasa**

Correr: `npm test -- enviar`
Esperado: PASS (3 tests).

- [ ] **Paso 6: Escribir los tests de casos de push que fallan**

`src/lib/casos/push.test.ts`:
```ts
import { describe, expect, it, vi } from 'vitest';
import type { EnviarPush } from '@/lib/push/enviar';
import { MENSAJES } from '@/lib/push/mensajes';
import { RepoEnMemoria } from '@/test/repo-en-memoria';
import { enviarPrueba, parsearSuscripcion } from './push';

describe('parsearSuscripcion', () => {
  it('extrae endpoint y claves del JSON de PushSubscription', () => {
    expect(
      parsearSuscripcion({ endpoint: 'https://push/1', keys: { p256dh: 'p', auth: 'a' } }),
    ).toEqual({ endpoint: 'https://push/1', p256dh: 'p', auth: 'a' });
  });

  it('devuelve null si falta algo', () => {
    expect(parsearSuscripcion({ endpoint: 'https://push/1' })).toBeNull();
    expect(parsearSuscripcion({ keys: { p256dh: 'p', auth: 'a' } })).toBeNull();
    expect(parsearSuscripcion(null)).toBeNull();
  });
});

describe('enviarPrueba', () => {
  it('envía solo a las suscripciones del usuario', async () => {
    const repo = new RepoEnMemoria();
    await repo.guardarSuscripcion('yo', { endpoint: 'https://push/mio', p256dh: 'p', auth: 'a' });
    await repo.guardarSuscripcion('otra', { endpoint: 'https://push/otro', p256dh: 'p', auth: 'a' });
    const enviar = vi.fn<EnviarPush>().mockResolvedValue(undefined);

    expect(await enviarPrueba(repo, enviar, 'yo')).toEqual({ exitosos: 1, fallidos: 0 });
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(enviar).toHaveBeenCalledWith(
      { endpoint: 'https://push/mio', p256dh: 'p', auth: 'a' },
      JSON.stringify(MENSAJES.prueba),
    );
  });

  it('devuelve null si el usuario no tiene suscripciones', async () => {
    const enviar = vi.fn<EnviarPush>();
    expect(await enviarPrueba(new RepoEnMemoria(), enviar, 'yo')).toBeNull();
    expect(enviar).not.toHaveBeenCalled();
  });
});
```

- [ ] **Paso 7: Correr y verificar que falla**

Correr: `npm test -- casos/push`
Esperado: FAIL, no se puede resolver `./push`.

- [ ] **Paso 8: Implementar casos de push**

`src/lib/casos/push.ts`:
```ts
import type { SuscripcionPush } from '@/lib/dominio/tipos';
import { enviarATodas, type EnviarPush } from '@/lib/push/enviar';
import { MENSAJES } from '@/lib/push/mensajes';
import type { Repositorio } from '@/lib/repositorio';

export function parsearSuscripcion(body: unknown): SuscripcionPush | null {
  if (typeof body !== 'object' || body === null) return null;
  const { endpoint, keys } = body as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof endpoint !== 'string' || typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string') {
    return null;
  }
  return { endpoint, p256dh: keys.p256dh, auth: keys.auth };
}

export async function enviarPrueba(repo: Repositorio, enviar: EnviarPush, userId: string) {
  const suscripciones = await repo.suscripciones(userId);
  if (suscripciones.length === 0) return null;
  return enviarATodas(suscripciones, MENSAJES.prueba, enviar, (e) => repo.borrarSuscripcion(e));
}
```

- [ ] **Paso 9: Correr y verificar que pasa**

Correr: `npm test -- casos/push`
Esperado: PASS (4 tests).

- [ ] **Paso 10: Escribir los tests del cron que fallan**

`src/lib/casos/recordatorios.test.ts`:
```ts
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { EnviarPush } from '@/lib/push/enviar';
import { MENSAJES } from '@/lib/push/mensajes';
import { RepoEnMemoria } from '@/test/repo-en-memoria';
import { procesarRecordatorios } from './recordatorios';

const a_las = (hora: string) => new Date(`2026-12-20T${hora}:00-03:00`);
const errorConStatus = (statusCode: number) => Object.assign(new Error('push'), { statusCode });

describe('procesarRecordatorios', () => {
  let repo: RepoEnMemoria;
  let enviar: Mock<EnviarPush>;

  beforeEach(async () => {
    repo = new RepoEnMemoria();
    await repo.insertarToma('2026-12-19', a_las('09:00')); // ayer tomada
    await repo.guardarSuscripcion('yo', { endpoint: 'https://push/1', p256dh: 'p', auth: 'a' });
    enviar = vi.fn<EnviarPush>().mockResolvedValue(undefined);
  });

  it('no hace nada antes de la hora', async () => {
    expect(await procesarRecordatorios(repo, enviar, a_las('22:00'))).toEqual([]);
    expect(enviar).not.toHaveBeenCalled();
  });

  it('envía el recordatorio y lo registra', async () => {
    const enviadas = await procesarRecordatorios(repo, enviar, a_las('23:05'));
    expect(enviadas).toEqual([{ tipo: 'recordatorio', fechaObjetivo: '2026-12-20' }]);
    expect(enviar).toHaveBeenCalledWith(
      { endpoint: 'https://push/1', p256dh: 'p', auth: 'a' },
      JSON.stringify(MENSAJES.recordatorio),
    );
    expect(repo.enviadas).toEqual(enviadas);
  });

  it('no repite en la siguiente corrida del cron', async () => {
    await procesarRecordatorios(repo, enviar, a_las('23:05'));
    await procesarRecordatorios(repo, enviar, a_las('23:10'));
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it('no envía si hoy ya está marcada', async () => {
    await repo.insertarToma('2026-12-20', a_las('21:00'));
    expect(await procesarRecordatorios(repo, enviar, a_las('23:05'))).toEqual([]);
  });

  it('envía el atrasado con el mensaje insistente', async () => {
    await repo.borrarToma('2026-12-19');
    const enviadas = await procesarRecordatorios(repo, enviar, a_las('09:05'));
    expect(enviadas).toEqual([{ tipo: 'atrasado', fechaObjetivo: '2026-12-19' }]);
    expect(enviar).toHaveBeenCalledWith(expect.anything(), JSON.stringify(MENSAJES.atrasado));
  });

  it('sin suscripciones no envía ni registra', async () => {
    await repo.borrarSuscripcion('https://push/1');
    expect(await procesarRecordatorios(repo, enviar, a_las('23:05'))).toEqual([]);
    expect(repo.enviadas).toEqual([]);
  });

  it('si todos los envíos fallan no registra, para reintentar en la próxima corrida', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    enviar.mockRejectedValue(errorConStatus(500));
    expect(await procesarRecordatorios(repo, enviar, a_las('23:05'))).toEqual([]);
    expect(repo.enviadas).toEqual([]);
  });
});
```

- [ ] **Paso 11: Correr y verificar que falla**

Correr: `npm test -- recordatorios`
Esperado: FAIL, no se puede resolver `./recordatorios`.

- [ ] **Paso 12: Implementar**

`src/lib/casos/recordatorios.ts`:
```ts
import { ayerEnZona, hoyEnZona } from '@/lib/dominio/fechas';
import { evaluarNotificaciones } from '@/lib/dominio/notificaciones';
import type { Notificacion } from '@/lib/dominio/tipos';
import { enviarATodas, type EnviarPush } from '@/lib/push/enviar';
import { MENSAJES } from '@/lib/push/mensajes';
import type { Repositorio } from '@/lib/repositorio';

export async function procesarRecordatorios(
  repo: Repositorio,
  enviar: EnviarPush,
  ahora: Date,
): Promise<Notificacion[]> {
  const hoy = hoyEnZona(ahora);
  const ayer = ayerEnZona(ahora);
  const [config, tomas, enviadas] = await Promise.all([
    repo.obtenerConfiguracion(),
    repo.tomasDe([hoy, ayer]),
    repo.notificacionesEnviadas([hoy, ayer]),
  ]);

  const pendientes = evaluarNotificaciones({
    ahora,
    config,
    hayTomaHoy: tomas.some((t) => t.fecha === hoy),
    hayTomaAyer: tomas.some((t) => t.fecha === ayer),
    enviadas,
  });
  if (pendientes.length === 0) return [];

  const suscripciones = await repo.suscripciones();
  if (suscripciones.length === 0) return [];

  const enviadasAhora: Notificacion[] = [];
  for (const notificacion of pendientes) {
    const { exitosos } = await enviarATodas(
      suscripciones,
      MENSAJES[notificacion.tipo],
      enviar,
      (endpoint) => repo.borrarSuscripcion(endpoint),
    );
    if (exitosos > 0) {
      await repo.registrarEnviada(notificacion, ahora);
      enviadasAhora.push(notificacion);
    }
  }
  return enviadasAhora;
}
```

- [ ] **Paso 13: Correr todo y verificar que pasa**

Correr: `npm test`
Esperado: PASS en todos los archivos.

- [ ] **Paso 14: Commit**

```bash
git add -A && git commit -m "feat: envío de push y procesamiento de recordatorios

Assisted-by: Claude Code"
```

---

### Tarea 7: Migración de base de datos

**Archivos:**
- Crear: `supabase/migrations/0001_inicial.sql`

- [ ] **Paso 1: Escribir la migración**

`supabase/migrations/0001_inicial.sql`:
```sql
-- Tomas: una fila por día en que se tomó la pastilla.
create table public.tomas (
  id uuid primary key default gen_random_uuid(),
  fecha date not null unique,
  marcada_at timestamptz not null default now()
);

-- Configuración compartida: una sola fila.
create table public.configuracion (
  id int primary key default 1 check (id = 1),
  hora_recordatorio time not null default '23:00',
  hora_atrasado time not null default '09:00',
  inicio_uso date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date
);

insert into public.configuracion (id) values (1);

-- Dispositivos suscriptos a push.
create table public.push_suscripciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  creada_at timestamptz not null default now()
);

-- Registro de avisos enviados, para no repetirlos.
create table public.notificaciones_enviadas (
  tipo text not null check (tipo in ('recordatorio', 'atrasado')),
  fecha_objetivo date not null,
  enviada_at timestamptz not null default now(),
  primary key (tipo, fecha_objetivo)
);

-- RLS sin políticas: solo la clave de servicio (servidor) accede.
alter table public.tomas enable row level security;
alter table public.configuracion enable row level security;
alter table public.push_suscripciones enable row level security;
alter table public.notificaciones_enviadas enable row level security;
```

- [ ] **Paso 2: Commit**

```bash
git add -A && git commit -m "feat: migración inicial del esquema

Assisted-by: Claude Code"
```

La migración se aplica en la Tarea 13, cuando exista el proyecto de Supabase.

---

### Tarea 8: Adaptadores de infraestructura

**Archivos:**
- Crear: `src/lib/supabase/servidor.ts`, `src/lib/supabase/navegador.ts`, `src/lib/supabase/admin.ts`, `src/lib/repositorio-supabase.ts`, `src/lib/auth.ts`, `src/lib/push/web-push.ts`

Estos archivos hablan con servicios externos y no tienen tests unitarios. Se verifican con `typecheck` ahora y en la prueba manual de la Tarea 13.

- [ ] **Paso 1: Clientes de Supabase**

`src/lib/supabase/servidor.ts`:
```ts
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function crearClienteServidor() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Llamado desde un Server Component: el proxy se encarga de refrescar la sesión.
          }
        },
      },
    },
  );
}
```

`src/lib/supabase/navegador.ts`:
```ts
import { createBrowserClient } from '@supabase/ssr';

export function crearClienteNavegador() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
```

`src/lib/supabase/admin.ts`:
```ts
import { createClient } from '@supabase/supabase-js';

export function crearClienteAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
```

- [ ] **Paso 2: Repositorio Supabase**

`src/lib/repositorio-supabase.ts`:
```ts
import { normalizarHora } from './dominio/fechas';
import type { TipoNotificacion } from './dominio/tipos';
import type { Repositorio } from './repositorio';
import { crearClienteAdmin } from './supabase/admin';

function verificar(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export function crearRepositorioSupabase(): Repositorio {
  const db = crearClienteAdmin();

  return {
    async tomasDe(fechas) {
      const { data, error } = await db.from('tomas').select('fecha, marcada_at').in('fecha', fechas);
      verificar(error);
      return (data ?? []).map((r) => ({ fecha: r.fecha as string, marcadaAt: r.marcada_at as string }));
    },

    async insertarToma(fecha, ahora) {
      const { error } = await db
        .from('tomas')
        .upsert({ fecha, marcada_at: ahora.toISOString() }, { onConflict: 'fecha', ignoreDuplicates: true });
      verificar(error);
    },

    async borrarToma(fecha) {
      const { error } = await db.from('tomas').delete().eq('fecha', fecha);
      verificar(error);
    },

    async obtenerConfiguracion() {
      const { data, error } = await db
        .from('configuracion')
        .select('hora_recordatorio, hora_atrasado, inicio_uso')
        .eq('id', 1)
        .single();
      verificar(error);
      return {
        horaRecordatorio: normalizarHora(data!.hora_recordatorio as string),
        horaAtrasado: normalizarHora(data!.hora_atrasado as string),
        inicioUso: data!.inicio_uso as string,
      };
    },

    async actualizarHoras({ horaRecordatorio, horaAtrasado }) {
      const { error } = await db
        .from('configuracion')
        .update({ hora_recordatorio: horaRecordatorio, hora_atrasado: horaAtrasado })
        .eq('id', 1);
      verificar(error);
    },

    async guardarSuscripcion(userId, s) {
      const { error } = await db
        .from('push_suscripciones')
        .upsert(
          { user_id: userId, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth },
          { onConflict: 'endpoint' },
        );
      verificar(error);
    },

    async suscripciones(userId) {
      let consulta = db.from('push_suscripciones').select('endpoint, p256dh, auth');
      if (userId) consulta = consulta.eq('user_id', userId);
      const { data, error } = await consulta;
      verificar(error);
      return (data ?? []).map((r) => ({
        endpoint: r.endpoint as string,
        p256dh: r.p256dh as string,
        auth: r.auth as string,
      }));
    },

    async borrarSuscripcion(endpoint) {
      const { error } = await db.from('push_suscripciones').delete().eq('endpoint', endpoint);
      verificar(error);
    },

    async notificacionesEnviadas(fechas) {
      const { data, error } = await db
        .from('notificaciones_enviadas')
        .select('tipo, fecha_objetivo')
        .in('fecha_objetivo', fechas);
      verificar(error);
      return (data ?? []).map((r) => ({
        tipo: r.tipo as TipoNotificacion,
        fechaObjetivo: r.fecha_objetivo as string,
      }));
    },

    async registrarEnviada(n, ahora) {
      const { error } = await db
        .from('notificaciones_enviadas')
        .upsert(
          { tipo: n.tipo, fecha_objetivo: n.fechaObjetivo, enviada_at: ahora.toISOString() },
          { onConflict: 'tipo,fecha_objetivo', ignoreDuplicates: true },
        );
      verificar(error);
    },
  };
}
```

- [ ] **Paso 3: Helper de autenticación para endpoints**

`src/lib/auth.ts`:
```ts
import { NextResponse } from 'next/server';
import { emailPermitido } from './acceso';
import { crearClienteServidor } from './supabase/servidor';

export async function usuarioPermitido(): Promise<{ id: string } | null> {
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !emailPermitido(user.email, process.env.ALLOWED_EMAILS)) return null;
  return { id: user.id };
}

export function noAutorizado() {
  return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
}
```

- [ ] **Paso 4: Adaptador de web-push**

`src/lib/push/web-push.ts`:
```ts
import webpush from 'web-push';
import type { EnviarPush } from './enviar';

let configurado = false;

export const enviarConWebPush: EnviarPush = async (suscripcion, payload) => {
  if (!configurado) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT!,
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      process.env.VAPID_PRIVATE_KEY!,
    );
    configurado = true;
  }
  await webpush.sendNotification(
    { endpoint: suscripcion.endpoint, keys: { p256dh: suscripcion.p256dh, auth: suscripcion.auth } },
    payload,
    { TTL: 60 * 60 * 12, urgency: 'high' },
  );
};
```

- [ ] **Paso 5: Verificar tipos**

Correr: `npm run typecheck`
Esperado: sin errores.

- [ ] **Paso 6: Commit**

```bash
git add -A && git commit -m "feat: adaptadores de Supabase y web-push

Assisted-by: Claude Code"
```

---

### Tarea 9: Login, callback y proxy

**Archivos:**
- Crear: `src/proxy.ts`, `src/app/login/page.tsx`, `src/app/login/boton-login.tsx`, `src/app/auth/callback/route.ts`

- [ ] **Paso 1: Proxy**

`src/proxy.ts`:
```ts
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { emailPermitido } from '@/lib/acceso';

const RUTAS_PUBLICAS = ['/login', '/auth/callback'];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Refresca la sesión si hace falta (no quitar).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const ruta = request.nextUrl.pathname;
  // Los endpoints validan por su cuenta (usuarioPermitido / CRON_SECRET).
  if (ruta.startsWith('/api/') || RUTAS_PUBLICAS.some((r) => ruta.startsWith(r))) {
    return response;
  }

  const redirigir = (destino: string) => {
    const redireccion = NextResponse.redirect(new URL(destino, request.url));
    response.cookies.getAll().forEach((c) => redireccion.cookies.set(c));
    return redireccion;
  };

  if (!user) return redirigir('/login');
  if (!emailPermitido(user.email, process.env.ALLOWED_EMAILS)) {
    return redirigir('/login?error=sin-acceso');
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icono/).*)'],
};
```

- [ ] **Paso 2: Callback de OAuth**

`src/app/auth/callback/route.ts`:
```ts
import { NextResponse, type NextRequest } from 'next/server';
import { crearClienteServidor } from '@/lib/supabase/servidor';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  if (code) {
    const supabase = await crearClienteServidor();
    await supabase.auth.exchangeCodeForSession(code);
  }
  return NextResponse.redirect(new URL('/', request.url));
}
```

- [ ] **Paso 3: Pantalla de login**

`src/app/login/boton-login.tsx`:
```tsx
'use client';

import { useEffect } from 'react';
import { crearClienteNavegador } from '@/lib/supabase/navegador';

export function BotonLogin({ sinAcceso }: { sinAcceso: boolean }) {
  useEffect(() => {
    if (sinAcceso) void crearClienteNavegador().auth.signOut();
  }, [sinAcceso]);

  function entrar() {
    void crearClienteNavegador().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }

  return (
    <>
      {sinAcceso && <p className="error">Esta cuenta no tiene acceso.</p>}
      <button className="boton-principal" onClick={entrar}>
        Entrar con Google
      </button>
    </>
  );
}
```

`src/app/login/page.tsx`:
```tsx
import { BotonLogin } from './boton-login';

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="contenedor centrado">
      <h1>¿Tomaste la pasti?</h1>
      <BotonLogin sinAcceso={error === 'sin-acceso'} />
    </main>
  );
}
```

- [ ] **Paso 4: Verificar**

Correr: `npm run typecheck && npm run build`
Esperado: sin errores. El build lista `ƒ Proxy (Middleware)` o un equivalente.

- [ ] **Paso 5: Commit**

```bash
git add -A && git commit -m "feat: login con Google y proxy de sesión

Assisted-by: Claude Code"
```

---

### Tarea 10: Endpoints

**Archivos:**
- Crear: `src/app/api/estado/route.ts`, `src/app/api/tomas/route.ts`, `src/app/api/configuracion/route.ts`, `src/app/api/push/suscripcion/route.ts`, `src/app/api/push/prueba/route.ts`, `src/app/api/cron/recordatorios/route.ts`

- [ ] **Paso 1: Estado**

`src/app/api/estado/route.ts`:
```ts
import { NextResponse } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { obtenerEstado } from '@/lib/casos/tomas';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

export async function GET() {
  if (!(await usuarioPermitido())) return noAutorizado();
  return NextResponse.json(await obtenerEstado(crearRepositorioSupabase(), new Date()));
}
```

- [ ] **Paso 2: Tomas**

`src/app/api/tomas/route.ts`:
```ts
import { NextResponse, type NextRequest } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { desmarcarToma, marcarToma, obtenerEstado, parsearDia } from '@/lib/casos/tomas';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

async function manejar(request: NextRequest, accion: typeof marcarToma) {
  if (!(await usuarioPermitido())) return noAutorizado();
  const body = await request.json().catch(() => null);
  const dia = parsearDia(body?.dia);
  if (!dia) return NextResponse.json({ error: 'dia debe ser "hoy" o "ayer"' }, { status: 400 });

  const repo = crearRepositorioSupabase();
  const ahora = new Date();
  await accion(repo, dia, ahora);
  return NextResponse.json(await obtenerEstado(repo, ahora));
}

export function POST(request: NextRequest) {
  return manejar(request, marcarToma);
}

export function DELETE(request: NextRequest) {
  return manejar(request, desmarcarToma);
}
```

- [ ] **Paso 3: Configuración**

`src/app/api/configuracion/route.ts`:
```ts
import { NextResponse, type NextRequest } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { validarHoras } from '@/lib/casos/configuracion';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

export async function GET() {
  if (!(await usuarioPermitido())) return noAutorizado();
  const { horaRecordatorio, horaAtrasado } = await crearRepositorioSupabase().obtenerConfiguracion();
  return NextResponse.json({ horaRecordatorio, horaAtrasado });
}

export async function PUT(request: NextRequest) {
  if (!(await usuarioPermitido())) return noAutorizado();
  const resultado = validarHoras(await request.json().catch(() => null));
  if (!resultado.ok) return NextResponse.json({ error: resultado.error }, { status: 400 });
  await crearRepositorioSupabase().actualizarHoras(resultado.horas);
  return NextResponse.json(resultado.horas);
}
```

- [ ] **Paso 4: Suscripción y prueba de push**

`src/app/api/push/suscripcion/route.ts`:
```ts
import { NextResponse, type NextRequest } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { parsearSuscripcion } from '@/lib/casos/push';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

export async function POST(request: NextRequest) {
  const usuario = await usuarioPermitido();
  if (!usuario) return noAutorizado();
  const suscripcion = parsearSuscripcion(await request.json().catch(() => null));
  if (!suscripcion) return NextResponse.json({ error: 'Suscripción inválida' }, { status: 400 });
  await crearRepositorioSupabase().guardarSuscripcion(usuario.id, suscripcion);
  return NextResponse.json({ ok: true });
}
```

`src/app/api/push/prueba/route.ts`:
```ts
import { NextResponse } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { enviarPrueba } from '@/lib/casos/push';
import { enviarConWebPush } from '@/lib/push/web-push';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

export async function POST() {
  const usuario = await usuarioPermitido();
  if (!usuario) return noAutorizado();
  const resultado = await enviarPrueba(crearRepositorioSupabase(), enviarConWebPush, usuario.id);
  if (!resultado) {
    return NextResponse.json(
      { error: 'No hay dispositivos con notificaciones activadas' },
      { status: 400 },
    );
  }
  return NextResponse.json(resultado);
}
```

- [ ] **Paso 5: Cron**

`src/app/api/cron/recordatorios/route.ts`:
```ts
import { NextResponse, type NextRequest } from 'next/server';
import { autorizarCron } from '@/lib/acceso';
import { procesarRecordatorios } from '@/lib/casos/recordatorios';
import { enviarConWebPush } from '@/lib/push/web-push';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

export async function POST(request: NextRequest) {
  if (!autorizarCron(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const enviadas = await procesarRecordatorios(
    crearRepositorioSupabase(),
    enviarConWebPush,
    new Date(),
  );
  return NextResponse.json({ enviadas });
}
```

- [ ] **Paso 6: Verificar**

Correr: `npm run typecheck && npm test && npm run build`
Esperado: todo OK. El build lista las 6 rutas `/api/...` como dinámicas (`ƒ`).

- [ ] **Paso 7: Commit**

```bash
git add -A && git commit -m "feat: endpoints de estado, tomas, configuración, push y cron

Assisted-by: Claude Code"
```

---

### Tarea 11: PWA (manifest, íconos, service worker)

**Archivos:**
- Crear: `src/app/manifest.ts`, `src/app/icono/[tamano]/route.tsx`, `public/sw.js`, `src/app/registrar-sw.tsx`, `src/lib/push/cliente.ts`
- Test: `src/lib/push/cliente.test.ts`

- [ ] **Paso 1: Manifest**

`src/app/manifest.ts`:
```ts
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '¿Tomaste la pasti?',
    short_name: 'Pasti',
    start_url: '/',
    display: 'standalone',
    background_color: '#fff5f8',
    theme_color: '#e0447c',
    icons: [
      { src: '/icono/192', sizes: '192x192', type: 'image/png' },
      { src: '/icono/512', sizes: '512x512', type: 'image/png' },
      { src: '/icono/512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
```

- [ ] **Paso 2: Íconos generados (sin archivos binarios)**

`src/app/icono/[tamano]/route.tsx`:
```tsx
import { ImageResponse } from 'next/og';

export async function GET(_request: Request, { params }: { params: Promise<{ tamano: string }> }) {
  const { tamano } = await params;
  const lado = tamano === '512' ? 512 : 192;
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#e0447c',
        }}
      >
        <div
          style={{
            width: lado * 0.5,
            height: lado * 0.5,
            borderRadius: '50%',
            background: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{ width: lado * 0.34, height: lado * 0.34, borderRadius: '50%', background: '#f472a6' }}
          />
        </div>
      </div>
    ),
    { width: lado, height: lado },
  );
}
```

- [ ] **Paso 3: Service worker**

`public/sw.js`:
```js
self.addEventListener('push', (event) => {
  const datos = event.data
    ? event.data.json()
    : { titulo: '¿Tomaste la pasti?', cuerpo: '', insistente: false };

  event.waitUntil(
    self.registration.showNotification(datos.titulo, {
      body: datos.cuerpo,
      icon: '/icono/192',
      badge: '/icono/192',
      requireInteraction: Boolean(datos.insistente),
      vibrate: datos.insistente ? [400, 200, 400, 200, 800] : [200],
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const abierta = ventanas.find((v) => 'focus' in v);
      if (abierta) return abierta.focus();
      return self.clients.openWindow('/');
    })(),
  );
});
```

- [ ] **Paso 4: Registrar el service worker**

`src/app/registrar-sw.tsx`:
```tsx
'use client';

import { useEffect } from 'react';

export function RegistrarServiceWorker() {
  useEffect(() => {
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js');
  }, []);
  return null;
}
```

- [ ] **Paso 5: Test del helper de clave VAPID que falla**

`src/lib/push/cliente.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { claveABytes } from './cliente';

describe('claveABytes', () => {
  it('decodifica base64 url-safe sin padding', () => {
    // "hola?" en base64 es "aG9sYT8=", url-safe sin padding: "aG9sYT8"
    expect(Array.from(claveABytes('aG9sYT8'))).toEqual([104, 111, 108, 97, 63]);
  });

  it('convierte - y _ a + y /', () => {
    // bytes [251, 255] en base64 es "+/8=", url-safe: "-_8"
    expect(Array.from(claveABytes('-_8'))).toEqual([251, 255]);
  });
});
```

Correr: `npm test -- cliente`
Esperado: FAIL, no se puede resolver `./cliente`.

- [ ] **Paso 6: Implementar el helper del navegador**

`src/lib/push/cliente.ts`:
```ts
export function claveABytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const relleno = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + relleno).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

export function soportaPush(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;
}

export async function notificacionesActivas(): Promise<boolean> {
  if (!soportaPush() || Notification.permission !== 'granted') return false;
  const registro = await navigator.serviceWorker.ready;
  return (await registro.pushManager.getSubscription()) !== null;
}

export async function activarNotificaciones(): Promise<void> {
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') throw new Error('No se dio permiso para mostrar notificaciones.');
  const registro = await navigator.serviceWorker.ready;
  const suscripcion = await registro.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: claveABytes(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
  });
  const respuesta = await fetch('/api/push/suscripcion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(suscripcion.toJSON()),
  });
  if (!respuesta.ok) throw new Error('No se pudo guardar la suscripción.');
}
```

Correr: `npm test -- cliente`
Esperado: PASS (2 tests).

- [ ] **Paso 7: Verificar**

Correr: `npm run typecheck && npm run build`
Esperado: sin errores. Aparecen `/manifest.webmanifest` e `/icono/[tamano]`.

- [ ] **Paso 8: Commit**

```bash
git add -A && git commit -m "feat: PWA con manifest, íconos y service worker

Assisted-by: Claude Code"
```

---

### Tarea 12: Pantallas y estilos

**Archivos:**
- Modificar: `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`
- Crear: `src/app/configuracion/page.tsx`

- [ ] **Paso 1: Layout**

Reemplazar `src/app/layout.tsx`:
```tsx
import type { Metadata, Viewport } from 'next';
import { RegistrarServiceWorker } from './registrar-sw';
import './globals.css';

export const metadata: Metadata = {
  title: '¿Tomaste la pasti?',
  description: 'Recordatorio diario de la pastilla',
  appleWebApp: { capable: true, title: 'Pasti', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: '#e0447c',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <RegistrarServiceWorker />
        {children}
      </body>
    </html>
  );
}
```

- [ ] **Paso 2: Estilos**

Reemplazar `src/app/globals.css`:
```css
:root {
  --rosa: #e0447c;
  --rosa-claro: #fde4ee;
  --fondo: #fff5f8;
  --texto: #3b1b2a;
  --gris: #7a6670;
  --verde: #1f8a4c;
  --alerta: #b45309;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  background: var(--fondo);
  color: var(--texto);
}

.contenedor { max-width: 480px; margin: 0 auto; padding: 24px 20px; }
.centrado { min-height: 100dvh; display: flex; flex-direction: column; justify-content: center; gap: 24px; text-align: center; }

.encabezado { display: flex; justify-content: space-between; align-items: center; }
.encabezado h1 { font-size: 1.3rem; margin: 0; }
.encabezado a { color: var(--texto); text-decoration: none; font-size: 1.4rem; }

.fecha { color: var(--gris); margin: 24px 0 16px; text-transform: none; }

.tarjeta { background: #fff; border-radius: 16px; padding: 20px; box-shadow: 0 2px 8px rgb(224 68 124 / 0.12); margin-bottom: 16px; }
.tomada { color: var(--verde); font-size: 1.5rem; font-weight: 600; margin: 0 0 4px; }
.detalle { color: var(--gris); margin: 0 0 12px; }
.aviso { border-left: 4px solid var(--alerta); }
.aviso p { margin: 0 0 12px; font-weight: 600; color: var(--alerta); }

button { font: inherit; cursor: pointer; border: none; border-radius: 12px; }
button:disabled { opacity: 0.6; cursor: default; }
.boton-principal { width: 100%; padding: 18px; background: var(--rosa); color: #fff; font-size: 1.2rem; font-weight: 600; }
.boton-secundario { width: 100%; padding: 14px; background: var(--rosa-claro); color: var(--texto); }
.boton-texto { padding: 8px 0; background: none; color: var(--gris); text-decoration: underline; }

.campo { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.campo input { font: inherit; padding: 8px; border: 1px solid #e5cbd6; border-radius: 8px; }

.error { color: #b91c1c; }
.ok { color: var(--verde); }
```

- [ ] **Paso 3: Pantalla principal**

Reemplazar `src/app/page.tsx`:
```tsx
'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { Estado } from '@/lib/casos/tomas';
import { formatearFechaLarga, formatearHora } from '@/lib/dominio/fechas';
import type { Dia } from '@/lib/dominio/tipos';

export default function Hoy() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    const respuesta = await fetch('/api/estado');
    if (respuesta.status === 401) {
      window.location.href = '/login';
      return;
    }
    if (!respuesta.ok) {
      setError('No se pudo cargar el estado.');
      return;
    }
    setEstado(await respuesta.json());
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function cambiar(dia: Dia, metodo: 'POST' | 'DELETE') {
    if (metodo === 'DELETE' && !confirm(`¿Seguro que querés desmarcar el día de ${dia}?`)) return;
    setOcupado(true);
    setError(null);
    try {
      const respuesta = await fetch('/api/tomas', {
        method: metodo,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dia }),
      });
      if (!respuesta.ok) throw new Error();
      setEstado(await respuesta.json());
    } catch {
      setError('No se pudo guardar, probá de nuevo.');
      await cargar();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main className="contenedor">
      <header className="encabezado">
        <h1>¿Tomaste la pasti?</h1>
        <Link href="/configuracion" aria-label="Configuración">
          ⚙️
        </Link>
      </header>

      {error && <p className="error">{error}</p>}
      {!estado && !error && <p className="fecha">Cargando…</p>}

      {estado && (
        <>
          <p className="fecha">{formatearFechaLarga(estado.hoy.fecha)}</p>

          <section className="tarjeta">
            {estado.hoy.toma ? (
              <>
                <p className="tomada">✅ Tomada</p>
                <p className="detalle">Anotada a las {formatearHora(estado.hoy.toma.marcadaAt)}</p>
                <button className="boton-texto" disabled={ocupado} onClick={() => cambiar('hoy', 'DELETE')}>
                  Deshacer
                </button>
              </>
            ) : (
              <button className="boton-principal" disabled={ocupado} onClick={() => cambiar('hoy', 'POST')}>
                Marcar como tomada
              </button>
            )}
          </section>

          {estado.ayer.visible &&
            (estado.ayer.toma ? (
              <section className="tarjeta">
                <p className="detalle">Ayer: ✅ Tomada</p>
                <button className="boton-texto" disabled={ocupado} onClick={() => cambiar('ayer', 'DELETE')}>
                  Deshacer
                </button>
              </section>
            ) : (
              <section className="tarjeta aviso">
                <p>⚠️ Ayer no se anotó</p>
                <button className="boton-secundario" disabled={ocupado} onClick={() => cambiar('ayer', 'POST')}>
                  La tomó ayer, me olvidé de anotar
                </button>
              </section>
            ))}
        </>
      )}
    </main>
  );
}
```

- [ ] **Paso 4: Pantalla de configuración**

`src/app/configuracion/page.tsx`:
```tsx
'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { activarNotificaciones, notificacionesActivas, soportaPush } from '@/lib/push/cliente';

export default function Configuracion() {
  const [horaRecordatorio, setHoraRecordatorio] = useState('');
  const [horaAtrasado, setHoraAtrasado] = useState('');
  const [soporta, setSoporta] = useState<boolean | null>(null);
  const [activas, setActivas] = useState<boolean | null>(null);
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    void (async () => {
      // Se calcula acá y no en el render para no romper la hidratación (en el servidor no hay window).
      setSoporta(soportaPush());
      const respuesta = await fetch('/api/configuracion');
      if (respuesta.status === 401) {
        window.location.href = '/login';
        return;
      }
      if (respuesta.ok) {
        const datos = await respuesta.json();
        setHoraRecordatorio(datos.horaRecordatorio);
        setHoraAtrasado(datos.horaAtrasado);
      }
      setActivas(await notificacionesActivas());
    })();
  }, []);

  async function ejecutar(accion: () => Promise<string>) {
    setOcupado(true);
    setMensaje(null);
    try {
      setMensaje({ texto: await accion(), error: false });
    } catch (e) {
      setMensaje({ texto: e instanceof Error ? e.message : 'Algo salió mal.', error: true });
    } finally {
      setOcupado(false);
    }
  }

  const guardarHoras = () =>
    ejecutar(async () => {
      const respuesta = await fetch('/api/configuracion', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ horaRecordatorio, horaAtrasado }),
      });
      if (!respuesta.ok) throw new Error((await respuesta.json()).error ?? 'No se pudo guardar.');
      return 'Horarios guardados.';
    });

  const activar = () =>
    ejecutar(async () => {
      await activarNotificaciones();
      setActivas(true);
      return 'Notificaciones activadas en este dispositivo.';
    });

  const probar = () =>
    ejecutar(async () => {
      const respuesta = await fetch('/api/push/prueba', { method: 'POST' });
      if (!respuesta.ok) throw new Error((await respuesta.json()).error ?? 'No se pudo enviar.');
      return 'Notificación de prueba enviada.';
    });

  return (
    <main className="contenedor">
      <header className="encabezado">
        <h1>Configuración</h1>
        <Link href="/" aria-label="Volver">
          ←
        </Link>
      </header>

      <section className="tarjeta" style={{ marginTop: 24 }}>
        <label className="campo">
          Recordatorio
          <input type="time" value={horaRecordatorio} onChange={(e) => setHoraRecordatorio(e.target.value)} />
        </label>
        <label className="campo">
          Aviso de atrasado
          <input type="time" value={horaAtrasado} onChange={(e) => setHoraAtrasado(e.target.value)} />
        </label>
        <button className="boton-secundario" disabled={ocupado || !horaRecordatorio} onClick={guardarHoras}>
          Guardar horarios
        </button>
      </section>

      <section className="tarjeta">
        {soporta === false ? (
          <p className="detalle">
            Este navegador no soporta notificaciones. En iPhone, primero agregá la app a la pantalla de inicio.
          </p>
        ) : (
          <>
            <p className="detalle">
              {activas === null
                ? 'Revisando notificaciones…'
                : activas
                  ? 'Notificaciones activas en este dispositivo ✅'
                  : 'Notificaciones no activadas en este dispositivo'}
            </p>
            {activas === false && (
              <button className="boton-principal" disabled={ocupado} onClick={activar}>
                Activar notificaciones en este dispositivo
              </button>
            )}
            {activas && (
              <button className="boton-secundario" disabled={ocupado} onClick={probar}>
                Enviar notificación de prueba
              </button>
            )}
          </>
        )}
      </section>

      {mensaje && <p className={mensaje.error ? 'error' : 'ok'}>{mensaje.texto}</p>}
    </main>
  );
}
```

- [ ] **Paso 5: Verificar**

Correr: `npm run lint && npm run typecheck && npm test && npm run build`
Esperado: todo OK.

- [ ] **Paso 6: Commit**

```bash
git add -A && git commit -m "feat: pantallas principal y de configuración

Assisted-by: Claude Code"
```

---

### Tarea 13: Guía de configuración, deploy y verificación en el dispositivo real

**Archivos:**
- Crear: `docs/setup.md`

- [ ] **Paso 1: Escribir `docs/setup.md`**

```markdown
# Configuración

## 1. Supabase
1. Crear un proyecto en https://supabase.com (plan Free). Región: São Paulo.
2. SQL Editor → pegar y correr `supabase/migrations/0001_inicial.sql`.
3. Project Settings → API: copiar la URL, la clave `anon`/publishable y la `service_role`/secret.

## 2. Google OAuth
1. https://console.cloud.google.com → crear un proyecto → "APIs y servicios" → "Pantalla de consentimiento de OAuth" (tipo Externo; agregar los dos emails como usuarios de prueba).
2. Credenciales → Crear ID de cliente OAuth → Aplicación web.
   - URI de redirección autorizado: `https://<proyecto>.supabase.co/auth/v1/callback`
3. En Supabase → Authentication → Sign In / Providers → Google: activar y pegar Client ID y Secret.
4. Supabase → Authentication → URL Configuration:
   - Site URL: `https://<app>.vercel.app`
   - Redirect URLs: `https://<app>.vercel.app/auth/callback` y `http://localhost:3000/auth/callback`

## 3. Claves VAPID
`npx web-push generate-vapid-keys`. La pública va en `NEXT_PUBLIC_VAPID_PUBLIC_KEY` y la privada en `VAPID_PRIVATE_KEY`. No se commitean.

## 4. Vercel
1. Importar el repo de GitHub en https://vercel.com/new.
2. Cargar todas las variables de `.env.example`. `CRON_SECRET`: generar con `openssl rand -hex 32`.
3. Deploy.

## 5. Cron en Supabase
1. Database → Extensions: activar `pg_cron` y `pg_net`.
2. SQL Editor:

    select cron.schedule(
      'recordatorios-pasti',
      '*/5 * * * *',
      $$
      select net.http_post(
        url := 'https://<app>.vercel.app/api/cron/recordatorios',
        headers := jsonb_build_object(
          'Authorization', 'Bearer <CRON_SECRET>',
          'Content-Type', 'application/json'
        ),
        body := '{}'::jsonb
      );
      $$
    );

3. Ver ejecuciones: `select * from cron.job_run_details order by start_time desc limit 10;`
   Ver respuestas HTTP: `select * from net._http_response order by created desc limit 10;`

## Desarrollo local
Copiar `.env.example` a `.env.local`, completar y correr `npm run dev`.
```

- [ ] **Paso 2: Commit y push**

```bash
git add -A && git commit -m "docs: guía de configuración y deploy

Assisted-by: Claude Code"
git push -u origin main
```

- [ ] **Paso 3: Configuración manual (la hace el usuario, guiado paso a paso)**

Seguir `docs/setup.md` secciones 1 a 5.

- [ ] **Paso 4: Verificación del cron sin push**

```bash
curl -i -X POST https://<app>.vercel.app/api/cron/recordatorios
```
Esperado: `401`.

```bash
curl -i -X POST -H "Authorization: Bearer <CRON_SECRET>" https://<app>.vercel.app/api/cron/recordatorios
```
Esperado: `200` con `{"enviadas":[]}`, todavía sin suscripciones.

- [ ] **Paso 5: Verificación en el Android real**

1. Abrir `https://<app>.vercel.app` en Chrome. Redirige a `/login`. Entrar con Google y llegar a "Hoy".
2. Entrar con una cuenta que no esté en `ALLOWED_EMAILS`. Esperado: "Esta cuenta no tiene acceso".
3. Menú de Chrome → "Instalar app". Abrir desde el ícono: se abre sin barra del navegador.
4. Configuración → "Activar notificaciones" → aceptar el permiso → "Enviar notificación de prueba". Esperado: llega "🔔 Prueba".
5. Poner el recordatorio unos 7 minutos más tarde y guardar. Cerrar la app. Esperado: llega "💊 ¿Tomaste la pasti?" dentro de los 5 minutos siguientes a esa hora, y solo una vez.
6. Marcar la toma de hoy. Como el recordatorio de hoy ya figura como enviado, borrar esa fila en el SQL Editor (`delete from notificaciones_enviadas where tipo = 'recordatorio';`) y esperar 10 minutos. Esperado: **no** llega nada, porque hay toma.
7. Deshacer con confirmación: la tarjeta vuelve a "Marcar como tomada".
8. Volver el recordatorio a 23:00.

- [ ] **Paso 6: Verificar que Supabase no se pause**

A la semana, confirmar en el panel de Supabase que el proyecto sigue activo y que `cron.job_run_details` tiene corridas recientes. Si se pausó, revisar una alternativa de cron externo.
