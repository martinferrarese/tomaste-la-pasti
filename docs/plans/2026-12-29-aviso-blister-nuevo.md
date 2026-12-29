# Avisos de blister nuevo: plan de implementación

> **Para workers agénticos:** SUB-SKILL REQUERIDO: usar executing-plans (modo subagente o inline). Los pasos usan checkbox (`- [ ]`). **Proyecto personal:** cada tarea termina con su commit en `main`, sin Jira ni Confluence. **No pushear hasta la Tarea 3:** Vercel publica con cada push y sin la migración los avisos se repetirían cada 5 minutos.

**Objetivo:** avisar una semana antes del blister nuevo, para conseguir la caja, y el día que empieza.

**Spec:** `docs/specs/2026-12-29-aviso-blister-nuevo-design.md`

**Arquitectura:** `evaluarNotificaciones` (pura) recibe los inicios de los blisters y suma dos tipos de aviso. `procesarRecordatorios` lee los inicios y elige el texto. Cron, endpoint, envío y service worker no cambian.

**Stack:** Next.js 16, Supabase, Vitest. Sin dependencias nuevas.

**Commits:** `{tipo}: {descripción}` con trailer `Assisted-by: Claude Code`.

**Privacidad:** el repo es público. Las fechas de tests y documentos son inventadas.

## Mapa de archivos

| Archivo | Cambio |
|---|---|
| `supabase/migrations/0003_avisos_blister.sql` | Nuevo: amplía el check de `tipo` |
| `src/lib/dominio/tipos.ts` | Tipos `caja` y `blister-nuevo` |
| `src/lib/dominio/notificaciones.ts` y su test | Reglas de los dos avisos |
| `src/lib/push/mensajes.ts` | Textos |
| `src/lib/casos/recordatorios.ts` y su test | Lee inicios y elige el texto |

---

### Tarea 1: Migración

- [ ] **Paso 1: Crear `supabase/migrations/0003_avisos_blister.sql`**

```sql
-- Avisos nuevos: conseguir la caja y empezar el blister.
alter table public.notificaciones_enviadas
  drop constraint notificaciones_enviadas_tipo_check,
  add constraint notificaciones_enviadas_tipo_check
    check (tipo in ('recordatorio', 'atrasado', 'caja', 'blister-nuevo'));
```

`notificaciones_enviadas_tipo_check` es el nombre que Postgres le da al check de columna de `0001`. Si no existiera, la sentencia falla entera y no cambia nada.

- [ ] **Paso 2: Commit** `feat: migración para los avisos de blister nuevo`

### Tarea 2: Reglas, textos y envío

**Paso 1 y 2 en rojo, 3 a 5 en verde.** Van en un solo commit porque sumar los tipos obliga a sumar los textos para que compile.

- [ ] **Paso 1: Tests de las reglas**

En `src/lib/dominio/notificaciones.test.ts`, agregar `inicios: [],` a `base` (después de `enviadas: [],`) y al final del archivo:

```ts
describe('avisos de blister', () => {
  // Fechas inventadas. Del 7/3 al 3/4: la 22 cae el 28/3 y el próximo empieza el 4/4.
  const inicio = '2027-03-07';
  const evaluar = (fecha: string, hora: string, cambios: Partial<EntradaEvaluacion> = {}) =>
    evaluarNotificaciones(base({ ahora: enAR(fecha, hora), inicios: [inicio], ...cambios }));

  it('avisa por la caja una semana antes del próximo, desde la hora', () => {
    expect(evaluar('2027-03-28', '08:59')).toEqual([]);
    expect(evaluar('2027-03-28', '09:00')).toEqual([
      { tipo: 'caja', fechaObjetivo: '2027-03-28' },
    ]);
  });

  it('no avisa por la caja el día anterior ni el siguiente', () => {
    expect(evaluar('2027-03-27', '12:00')).toEqual([]);
    expect(evaluar('2027-03-29', '12:00')).toEqual([]);
  });

  it('avisa el día propuesto si el blister nuevo no está creado', () => {
    expect(evaluar('2027-04-04', '08:59')).toEqual([]);
    expect(evaluar('2027-04-04', '09:00')).toEqual([
      { tipo: 'blister-nuevo', fechaObjetivo: '2027-04-04' },
    ]);
    expect(evaluar('2027-04-03', '12:00')).toEqual([]);
    expect(evaluar('2027-04-05', '12:00')).toEqual([]);
  });

  it('avisa el día que empieza si ya está creado', () => {
    expect(evaluar('2027-04-04', '09:00', { inicios: [inicio, '2027-04-04'] })).toEqual([
      { tipo: 'blister-nuevo', fechaObjetivo: '2027-04-04' },
    ]);
  });

  it('si se creó con fecha posterior, avisa el día real y no el propuesto', () => {
    const inicios = [inicio, '2027-04-06'];
    expect(evaluar('2027-04-04', '12:00', { inicios })).toEqual([]);
    expect(evaluar('2027-04-06', '09:00', { inicios })).toEqual([
      { tipo: 'blister-nuevo', fechaObjetivo: '2027-04-06' },
    ]);
  });

  it('no repite los avisos ya enviados', () => {
    expect(
      evaluar('2027-03-28', '12:00', {
        enviadas: [{ tipo: 'caja', fechaObjetivo: '2027-03-28' }],
      }),
    ).toEqual([]);
    expect(
      evaluar('2027-04-04', '12:00', {
        inicios: [inicio, '2027-04-04'],
        enviadas: [{ tipo: 'blister-nuevo', fechaObjetivo: '2027-04-04' }],
      }),
    ).toEqual([]);
  });

  it('usa la hora configurada para el atrasado', () => {
    const config = { horaRecordatorio: '23:00', horaAtrasado: '10:30', inicioUso: '2026-12-01' };
    expect(evaluar('2027-03-28', '10:00', { config })).toEqual([]);
    expect(evaluar('2027-03-28', '10:30', { config })).toHaveLength(1);
  });

  it('cruza el año', () => {
    const inicios = ['2027-12-15'];
    expect(evaluar('2028-01-05', '09:00', { inicios })).toEqual([
      { tipo: 'caja', fechaObjetivo: '2028-01-05' },
    ]);
    expect(evaluar('2028-01-12', '09:00', { inicios })).toEqual([
      { tipo: 'blister-nuevo', fechaObjetivo: '2028-01-12' },
    ]);
  });

  it('convive con el atrasado', () => {
    expect(evaluar('2027-04-04', '09:00', { hayTomaAyer: false })).toEqual([
      { tipo: 'atrasado', fechaObjetivo: '2027-04-03' },
      { tipo: 'blister-nuevo', fechaObjetivo: '2027-04-04' },
    ]);
  });

  it('sin blisters no avisa nada', () => {
    expect(evaluar('2027-04-04', '12:00', { inicios: [] })).toEqual([]);
  });
});
```

- [ ] **Paso 2: Tests del envío**

En `src/lib/casos/recordatorios.test.ts`, antes del cierre del `describe`:

```ts
  describe('avisos de blister', () => {
    const el = (fecha: string, hora: string) => new Date(`${fecha}T${hora}:00-03:00`);

    beforeEach(async () => {
      await repo.crearBlister('2027-03-07');
      await repo.insertarToma('2027-03-27', el('2027-03-27', '22:00'));
      await repo.insertarToma('2027-04-03', el('2027-04-03', '22:00'));
    });

    it('envía el de la caja', async () => {
      await procesarRecordatorios(repo, enviar, el('2027-03-28', '09:00'));
      expect(enviar.mock.calls.map((c) => c[1])).toEqual([JSON.stringify(MENSAJES.caja)]);
    });

    it('invita a crear el blister si falta, y no repite cuando lo crean', async () => {
      await procesarRecordatorios(repo, enviar, el('2027-04-04', '09:00'));
      await repo.crearBlister('2027-04-04');
      await procesarRecordatorios(repo, enviar, el('2027-04-04', '09:05'));
      expect(enviar.mock.calls.map((c) => c[1])).toEqual([
        JSON.stringify(MENSAJES['blister-nuevo-sin-crear']),
      ]);
    });

    it('avisa que empieza si ya está creado', async () => {
      await repo.crearBlister('2027-04-04');
      await procesarRecordatorios(repo, enviar, el('2027-04-04', '09:00'));
      expect(enviar.mock.calls.map((c) => c[1])).toEqual([
        JSON.stringify(MENSAJES['blister-nuevo']),
      ]);
    });
  });
```

Correr `npm test`. Esperado: FAIL solo en los tests nuevos que esperan un aviso.

- [ ] **Paso 3: Tipos y textos**

En `tipos.ts`:

```ts
export type TipoNotificacion = 'recordatorio' | 'atrasado' | 'caja' | 'blister-nuevo';
```

En `mensajes.ts`, cambiar el tipo de `MENSAJES` y agregar los textos antes de `prueba`:

```ts
export const MENSAJES: Record<
  TipoNotificacion | 'blister-nuevo-sin-crear' | 'prueba',
  MensajePush
> = {
```

```ts
  caja: {
    titulo: '📦 En una semana empieza el blister nuevo',
    cuerpo: '¿Ya tienen la caja?',
    insistente: false,
  },
  'blister-nuevo': {
    titulo: '🌸 Hoy empieza el blister nuevo',
    cuerpo: 'Ya está listo para anotar.',
    insistente: false,
  },
  'blister-nuevo-sin-crear': {
    titulo: '🌸 Hoy toca blister nuevo',
    cuerpo: 'Crealo en la app para poder anotar.',
    insistente: false,
  },
```

- [ ] **Paso 4: Reglas en `notificaciones.ts`**

Imports, reemplazando el de `./fechas`:

```ts
import { elegirBlisters, finDeBlister } from './blister';
import { ayerEnZona, horaEnZona, hoyEnZona, sumarDias } from './fechas';
```

En `EntradaEvaluacion`, `inicios: string[]; // de todos los blisters`, y sumar `inicios` al destructuring. Antes de `return resultado;`:

```ts
  const { visible, proximo } = elegirBlisters(inicios, hoy);
  if (visible && hora >= config.horaAtrasado) {
    const siguiente = sumarDias(finDeBlister(visible), 1);

    const caja: Notificacion = { tipo: 'caja', fechaObjetivo: hoy };
    if (hoy === sumarDias(siguiente, -7) && !yaEnviada(caja)) resultado.push(caja);

    const nuevo: Notificacion = { tipo: 'blister-nuevo', fechaObjetivo: hoy };
    const empiezaHoy = hoy === visible || (hoy === siguiente && !proximo);
    if (empiezaHoy && !yaEnviada(nuevo)) resultado.push(nuevo);
  }
```

- [ ] **Paso 5: Envío en `recordatorios.ts`**

Sumar `repo.iniciosDeBlisters()` al `Promise.all` (`const [config, tomas, enviadas, inicios]`), pasar `inicios` a `evaluarNotificaciones` y, dentro del `for`:

```ts
    const sinCrear = notificacion.tipo === 'blister-nuevo' && !inicios.includes(hoy);
    const mensaje = MENSAJES[sinCrear ? 'blister-nuevo-sin-crear' : notificacion.tipo];
```

y usar `mensaje` en `enviarATodas` en lugar de `MENSAJES[notificacion.tipo]`.

- [ ] **Paso 6: Verificar**

Correr `npm test`, `npx tsc --noEmit`, `npm run lint` y `npm run build`. Esperado: todo OK, incluidos los tests anteriores.

- [ ] **Paso 7: Commit** `feat: avisos de caja y de blister nuevo`

### Tarea 3: Publicar

- [ ] **Paso 1:** el usuario corre `0003_avisos_blister.sql` en el SQL Editor de Supabase. Esperado: "Success. No rows returned". **No seguir sin su confirmación.**
- [ ] **Paso 2:** revisar que el diff a publicar no tenga claves ni fechas reales, y pushear.
- [ ] **Paso 3:** esperar el deploy de Vercel y llamar al endpoint del cron con el secreto. Esperado: 200, sin avisos de blister fuera de su día.
- [ ] **Paso 4:** la comprobación real es el primer aviso de `caja`, en el celular del usuario.
