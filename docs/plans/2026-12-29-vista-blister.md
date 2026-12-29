# Vista de blister: plan de implementación

> **Para workers agénticos:** SUB-SKILL REQUERIDO: usar executing-plans (modo subagente o inline). Los pasos usan checkbox (`- [ ]`). **Proyecto personal:** cada tarea termina con su commit en `main`, sin Jira ni Confluence. **No pushear hasta la Tarea 6:** Vercel publica con cada push y el código necesita la tabla nueva.

**Objetivo:** que la pantalla principal sea el blister de 28 pastillas, marcable al tocarlo, con la opción de empezar uno nuevo.

**Spec:** `docs/specs/2026-12-29-vista-blister-design.md`

**Arquitectura:** solo se guarda la fecha de inicio. Funciones puras calculan las 28 pastillas a partir del inicio, las tomas y la fecha de hoy. Los casos de uso reciben un `Repositorio` y los endpoints son adaptadores finos.

**Stack:** Next.js 16, Supabase, Vitest. Sin dependencias nuevas.

**Commits:** `{tipo}: {descripción}` con trailer `Assisted-by: Claude Code`.

**Privacidad:** el repo es público. Las fechas de tests y documentos son inventadas.

## Mapa de archivos

| Archivo | Cambio |
|---|---|
| `src/lib/dominio/fechas.ts` | Agrega `sumarDias` y `esFechaValida` |
| `src/lib/dominio/blister.ts` | Nuevo: cálculo del blister |
| `src/lib/dominio/tipos.ts` | Quita `Dia` |
| `src/lib/repositorio.ts`, `repositorio-supabase.ts`, `src/test/repo-en-memoria.ts` | `tomasEntre`, `iniciosDeBlisters`, `crearBlister` |
| `src/lib/casos/tomas.ts` | Estado nuevo; anotar por fecha |
| `src/lib/casos/blisters.ts` | Nuevo: crear blister |
| `src/app/api/tomas/route.ts`, `src/app/api/blisters/route.ts` | Endpoints |
| `src/app/blister.tsx`, `src/app/nuevo-blister.tsx`, `src/app/page.tsx`, `globals.css` | Pantalla |
| `supabase/migrations/0002_blisters.sql`, `docs/setup.md` | Tabla y guía |

---

### Tarea 1: Fechas y cálculo del blister

**Archivos:** modificar `src/lib/dominio/fechas.ts` y `fechas.test.ts`; crear `src/lib/dominio/blister.ts` y `blister.test.ts`.

- [ ] **Paso 1: Tests que fallan**

En `fechas.test.ts`, sumar `sumarDias` y `esFechaValida` al import y agregar:

```ts
describe('operaciones con fechas', () => {
  it('suma y resta días cruzando meses y años', () => {
    expect(sumarDias('2027-12-31', 1)).toBe('2028-01-01');
    expect(sumarDias('2027-03-01', -1)).toBe('2027-02-28');
    expect(sumarDias('2027-03-07', 0)).toBe('2027-03-07');
  });

  it('valida fechas reales con formato YYYY-MM-DD', () => {
    expect(esFechaValida('2028-02-29')).toBe(true);
    expect(esFechaValida('2027-02-29')).toBe(false);
    expect(esFechaValida('2027-13-01')).toBe(false);
    expect(esFechaValida('7/3/2027')).toBe(false);
    expect(esFechaValida(undefined)).toBe(false);
  });
});
```

`src/lib/dominio/blister.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  armarBlister,
  elegirBlisters,
  finDeBlister,
  numeroDePastilla,
  sugerirInicio,
  validarInicio,
} from './blister';
import { sumarDias } from './fechas';

// Domingo. La 28 cae el sábado 2027-04-03.
const INICIO = '2027-03-07';
const pastilla = (hoy: string, numero: number, tomadas: string[] = []) =>
  armarBlister(INICIO, tomadas, hoy).pastillas[numero - 1];

describe('armarBlister', () => {
  it('tiene 28 pastillas con fechas consecutivas, incluso al cruzar el año', () => {
    const b = armarBlister('2027-12-19', [], '2027-12-19');
    expect(b.pastillas).toHaveLength(28);
    expect(b.pastillas[0]).toMatchObject({ numero: 1, fecha: '2027-12-19' });
    expect(b.pastillas[13]).toMatchObject({ numero: 14, fecha: '2028-01-01' });
    expect(b.fin).toBe('2028-01-15');
  });

  it('las primeras 24 son activas y las últimas 4 no', () => {
    const { pastillas } = armarBlister(INICIO, [], INICIO);
    expect(pastillas.filter((p) => p.activa).map((p) => p.numero)).toEqual(
      Array.from({ length: 24 }, (_, i) => i + 1),
    );
  });

  it('la tira de días arranca en el día de inicio', () => {
    expect(armarBlister(INICIO, [], INICIO).dias).toEqual([
      'Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb',
    ]);
    expect(armarBlister('2027-03-10', [], '2027-03-10').dias).toEqual([
      'Mié', 'Jue', 'Vie', 'Sáb', 'Dom', 'Lun', 'Mar',
    ]);
  });

  it('distingue tomada, sin anotar y pendiente', () => {
    const hoy = '2027-03-10'; // pastilla 4
    expect(pastilla(hoy, 1, ['2027-03-07']).estado).toBe('tomada');
    expect(pastilla(hoy, 2).estado).toBe('sin-anotar');
    expect(pastilla(hoy, 4).estado).toBe('pendiente');
    expect(pastilla(hoy, 4, [hoy]).estado).toBe('tomada');
    expect(pastilla(hoy, 5).estado).toBe('pendiente');
  });

  it('solo se pueden tocar la de hoy y la de ayer, estén tomadas o no', () => {
    const hoy = '2027-03-10';
    for (const tomadas of [[], ['2027-03-08', '2027-03-09', hoy]]) {
      const { pastillas } = armarBlister(INICIO, tomadas, hoy);
      expect(pastillas.filter((p) => p.tocable).map((p) => p.numero)).toEqual([3, 4]);
      expect(pastillas.filter((p) => p.esHoy).map((p) => p.numero)).toEqual([4]);
    }
  });
});

describe('numeroDePastilla', () => {
  it('devuelve el número dentro del blister y null afuera', () => {
    expect(numeroDePastilla(INICIO, INICIO)).toBe(1);
    expect(numeroDePastilla(INICIO, finDeBlister(INICIO))).toBe(28);
    expect(numeroDePastilla(INICIO, '2027-03-06')).toBeNull();
    expect(numeroDePastilla(INICIO, '2027-04-04')).toBeNull();
  });
});

describe('elegirBlisters', () => {
  const inicios = ['2027-04-04', INICIO];

  it('el último día muestra el actual y anuncia el próximo', () => {
    expect(elegirBlisters(inicios, '2027-04-03')).toEqual({
      visible: INICIO, anterior: null, proximo: '2027-04-04',
    });
  });

  it('el primer día muestra el nuevo y recuerda el anterior', () => {
    expect(elegirBlisters(inicios, '2027-04-04')).toEqual({
      visible: '2027-04-04', anterior: INICIO, proximo: null,
    });
  });

  it('sin blisters no hay nada para mostrar', () => {
    expect(elegirBlisters([], INICIO)).toEqual({ visible: null, anterior: null, proximo: null });
  });
});

describe('sugerirInicio', () => {
  const fin = finDeBlister(INICIO);
  const siguiente = sumarDias(fin, 1);

  it('no ofrece uno nuevo mientras falte la 28', () => {
    expect(sugerirInicio([INICIO], [], '2027-03-20')).toBeNull();
    expect(sugerirInicio([INICIO], [], fin)).toBeNull();
  });

  it('lo ofrece al anotar la 28 o cuando pasó su fecha', () => {
    expect(sugerirInicio([INICIO], [fin], fin)).toBe(siguiente);
    expect(sugerirInicio([INICIO], [], '2027-04-06')).toBe(siguiente);
  });

  it('no lo ofrece si ya hay uno a futuro', () => {
    expect(sugerirInicio([INICIO, siguiente], [fin], fin)).toBeNull();
  });

  it('sin blisters propone hoy', () => {
    expect(sugerirInicio([], [], '2027-03-20')).toBe('2027-03-20');
  });
});

describe('validarInicio', () => {
  const hoy = '2027-04-03';

  it('acepta desde el día siguiente a la 28 hasta hoy + 7', () => {
    expect(validarInicio('2027-04-04', [INICIO], hoy)).toBeNull();
    expect(validarInicio('2027-04-10', [INICIO], hoy)).toBeNull();
  });

  it('rechaza una fecha que pisa el blister anterior', () => {
    expect(validarInicio('2027-04-03', [INICIO], hoy)).toMatch(/anterior/);
  });

  it('rechaza más de 7 días a futuro', () => {
    expect(validarInicio('2027-04-11', [INICIO], hoy)).toMatch(/7 días/);
  });

  it('rechaza fechas mal formadas', () => {
    expect(validarInicio('mañana', [], hoy)).toMatch(/válida/);
    expect(validarInicio(null, [], hoy)).toMatch(/válida/);
  });

  it('acepta repetir un inicio existente', () => {
    expect(validarInicio(INICIO, [INICIO], hoy)).toBeNull();
  });
});
```

- [ ] **Paso 2:** `npm test`. Esperado: FAIL por `sumarDias` y `./blister` inexistentes.

- [ ] **Paso 3: Implementar**

En `fechas.ts`, reemplazar `diaAnterior` por:

```ts
export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diaAnterior(fecha: string): string {
  return sumarDias(fecha, -1);
}

export function esFechaValida(valor: unknown): valor is string {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const d = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valor;
}
```

`src/lib/dominio/blister.ts`:

```ts
import { diaAnterior, esFechaValida, sumarDias } from './fechas';

const PASTILLAS = 28;
const ACTIVAS = 24;
const MAXIMO_DIAS_A_FUTURO = 7;
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export interface Pastilla {
  numero: number;
  fecha: string; // YYYY-MM-DD
  activa: boolean;
  estado: 'tomada' | 'sin-anotar' | 'pendiente';
  esHoy: boolean;
  tocable: boolean;
}

export interface Blister {
  inicio: string;
  fin: string;
  dias: string[];
  pastillas: Pastilla[];
}

export function finDeBlister(inicio: string): string {
  return sumarDias(inicio, PASTILLAS - 1);
}

export function numeroDePastilla(inicio: string, fecha: string): number | null {
  const dias = (Date.parse(fecha) - Date.parse(inicio)) / 86_400_000;
  return dias >= 0 && dias < PASTILLAS ? dias + 1 : null;
}

export function armarBlister(inicio: string, fechasTomadas: string[], hoy: string): Blister {
  const ayer = diaAnterior(hoy);
  const primerDia = new Date(`${inicio}T00:00:00Z`).getUTCDay();
  return {
    inicio,
    fin: finDeBlister(inicio),
    dias: DIAS.map((_, i) => DIAS[(primerDia + i) % 7]),
    pastillas: Array.from({ length: PASTILLAS }, (_, i) => {
      const fecha = sumarDias(inicio, i);
      const tomada = fechasTomadas.includes(fecha);
      return {
        numero: i + 1,
        fecha,
        activa: i < ACTIVAS,
        estado: tomada ? 'tomada' : fecha < hoy ? 'sin-anotar' : 'pendiente',
        esHoy: fecha === hoy,
        tocable: fecha === hoy || fecha === ayer,
      };
    }),
  };
}

export function elegirBlisters(inicios: string[], hoy: string) {
  const orden = [...inicios].sort();
  const empezados = orden.filter((i) => i <= hoy);
  return {
    visible: empezados.at(-1) ?? null,
    anterior: empezados.at(-2) ?? null,
    proximo: orden.find((i) => i > hoy) ?? null,
  };
}

/** Fecha propuesta para empezar un blister, o null si todavía no corresponde. */
export function sugerirInicio(
  inicios: string[],
  fechasTomadas: string[],
  hoy: string,
): string | null {
  const { visible, proximo } = elegirBlisters(inicios, hoy);
  if (proximo) return null;
  if (!visible) return hoy;
  const fin = finDeBlister(visible);
  return hoy > fin || fechasTomadas.includes(fin) ? sumarDias(fin, 1) : null;
}

/** Devuelve el mensaje de error, o null si el inicio es válido. */
export function validarInicio(inicio: unknown, inicios: string[], hoy: string): string | null {
  if (!esFechaValida(inicio)) return 'La fecha no es válida.';
  if (inicios.includes(inicio)) return null;
  const ultimo = [...inicios].sort().at(-1);
  if (ultimo && inicio <= finDeBlister(ultimo)) {
    return 'La fecha se superpone con el blister anterior.';
  }
  if (inicio > sumarDias(hoy, MAXIMO_DIAS_A_FUTURO)) {
    return 'La fecha no puede ser más de 7 días después de hoy.';
  }
  return null;
}
```

- [ ] **Paso 4:** `npm test`. Esperado: PASS.
- [ ] **Paso 5:** commit `feat: cálculo del blister a partir de su fecha de inicio`.

---

### Tarea 2: Tabla y repositorio

**Archivos:** crear `supabase/migrations/0002_blisters.sql`; modificar los tres archivos del repositorio y `docs/setup.md`.

- [ ] **Paso 1: Migración**

```sql
-- Blisters: solo la fecha de la primera pastilla. El resto se calcula.
create table public.blisters (
  id uuid primary key default gen_random_uuid(),
  inicio date not null unique,
  creado_at timestamptz not null default now()
);

-- Igual que las demás tablas: solo accede el servidor.
alter table public.blisters enable row level security;
grant select, insert, update, delete on public.blisters to service_role;
```

- [ ] **Paso 2: Interfaz.** En `Repositorio`, después de `tomasDe`:

```ts
  /** Ambos extremos incluidos. */
  tomasEntre(desde: string, hasta: string): Promise<Toma[]>;
  iniciosDeBlisters(): Promise<string[]>;
  /** Idempotente por fecha de inicio. */
  crearBlister(inicio: string): Promise<void>;
```

- [ ] **Paso 3: Fake.** En `RepoEnMemoria`:

```ts
  inicios: string[] = [];

  async tomasEntre(desde: string, hasta: string) {
    return [...this.tomas.values()].filter((t) => t.fecha >= desde && t.fecha <= hasta);
  }

  async iniciosDeBlisters() {
    return [...this.inicios];
  }

  async crearBlister(inicio: string) {
    if (!this.inicios.includes(inicio)) this.inicios.push(inicio);
  }
```

- [ ] **Paso 4: Supabase.** En `crearRepositorioSupabase`:

```ts
    async tomasEntre(desde, hasta) {
      const { data, error } = await db
        .from('tomas')
        .select('fecha, marcada_at')
        .gte('fecha', desde)
        .lte('fecha', hasta);
      verificar(error);
      return (data ?? []).map((r) => ({ fecha: r.fecha as string, marcadaAt: r.marcada_at as string }));
    },

    async iniciosDeBlisters() {
      const { data, error } = await db.from('blisters').select('inicio');
      verificar(error);
      return (data ?? []).map((r) => r.inicio as string);
    },

    async crearBlister(inicio) {
      const { error } = await db
        .from('blisters')
        .upsert({ inicio }, { onConflict: 'inicio', ignoreDuplicates: true });
      verificar(error);
    },
```

- [ ] **Paso 5: Guía.** En `docs/setup.md`, el paso 1.2 pasa a decir: "SQL Editor → pegar y correr, en orden, los archivos de `supabase/migrations/`."
- [ ] **Paso 6:** `npm run typecheck && npm test`. Esperado: sin errores.
- [ ] **Paso 7:** commit `feat: tabla y repositorio de blisters`.

---

### Tarea 3: Casos de uso y endpoints

**Archivos:** modificar `src/lib/casos/tomas.ts`, `tomas.test.ts`, `src/lib/dominio/tipos.ts`, `src/app/api/tomas/route.ts`; crear `src/lib/casos/blisters.ts`, `blisters.test.ts`, `src/app/api/blisters/route.ts`.

La pantalla actual deja de compilar hasta la Tarea 4, por eso el typecheck completo se corre ahí y las dos tareas comparten commit.

- [ ] **Paso 1: Tests que fallan**

Reemplazar `tomas.test.ts`:

```ts
import { beforeEach, describe, expect, it } from 'vitest';
import { RepoEnMemoria } from '@/test/repo-en-memoria';
import { desmarcarToma, fechaEditable, marcarToma, obtenerEstado } from './tomas';

const INICIO = '2027-03-07';
const FIN = '2027-04-03';
const alas20 = (fecha: string) => new Date(`${fecha}T20:00:00-03:00`);

describe('obtenerEstado', () => {
  let repo: RepoEnMemoria;
  beforeEach(() => {
    repo = new RepoEnMemoria();
    repo.inicios = [INICIO];
  });

  it('sin blisters propone empezar uno hoy', async () => {
    repo.inicios = [];
    expect(await obtenerEstado(repo, alas20('2027-03-10'))).toEqual({
      hoy: '2027-03-10',
      blister: null,
      proximo: null,
      inicioSugerido: '2027-03-10',
      ayerSinAnotar: null,
    });
  });

  it('muestra las tomas en el blister actual', async () => {
    await marcarToma(repo, '2027-03-09', alas20('2027-03-09'));
    const estado = await obtenerEstado(repo, alas20('2027-03-10'));
    expect(estado.blister?.pastillas[2].estado).toBe('tomada');
    expect(estado.blister?.pastillas[3]).toMatchObject({ estado: 'pendiente', esHoy: true });
    expect(estado.ayerSinAnotar).toBeNull();
    expect(estado.inicioSugerido).toBeNull();
  });

  it('avisa si ayer quedó sin anotar en el blister visible', async () => {
    const estado = await obtenerEstado(repo, alas20('2027-03-10'));
    expect(estado.ayerSinAnotar).toEqual({
      fecha: '2027-03-09', numero: 3, enBlisterAnterior: false,
    });
  });

  it('el primer día no avisa por ayer si no había blister', async () => {
    expect((await obtenerEstado(repo, alas20(INICIO))).ayerSinAnotar).toBeNull();
  });

  it('al anotar la 28 ofrece el nuevo', async () => {
    await marcarToma(repo, FIN, alas20(FIN));
    expect((await obtenerEstado(repo, alas20(FIN))).inicioSugerido).toBe('2027-04-04');
  });

  it('con el próximo creado sigue mostrando el actual hasta que empiece', async () => {
    repo.inicios.push('2027-04-04');
    const estado = await obtenerEstado(repo, alas20(FIN));
    expect(estado.blister?.inicio).toBe(INICIO);
    expect(estado.proximo).toBe('2027-04-04');
  });

  it('el primer día del nuevo avisa si faltó la 28 del anterior', async () => {
    repo.inicios.push('2027-04-04');
    const antes = await obtenerEstado(repo, alas20('2027-04-04'));
    expect(antes.blister?.inicio).toBe('2027-04-04');
    expect(antes.ayerSinAnotar).toEqual({ fecha: FIN, numero: 28, enBlisterAnterior: true });

    await marcarToma(repo, FIN, alas20('2027-04-04'));
    expect((await obtenerEstado(repo, alas20('2027-04-04'))).ayerSinAnotar).toBeNull();
  });
});

describe('marcar y desmarcar', () => {
  it('marcar dos veces conserva la hora original y desmarcar dos veces no falla', async () => {
    const repo = new RepoEnMemoria();
    const fecha = '2027-03-10';
    await marcarToma(repo, fecha, alas20(fecha));
    await marcarToma(repo, fecha, new Date('2027-03-10T21:00:00-03:00'));
    expect(repo.tomas.get(fecha)?.marcadaAt).toBe(alas20(fecha).toISOString());
    await desmarcarToma(repo, fecha);
    await desmarcarToma(repo, fecha);
    expect(repo.tomas.size).toBe(0);
  });
});

describe('fechaEditable', () => {
  // 00:05 del 11 en Argentina: la app pudo quedar abierta desde el 10.
  const ahora = new Date('2027-03-11T00:05:00-03:00');

  it('acepta hoy y ayer en zona argentina', () => {
    expect(fechaEditable('2027-03-11', ahora)).toBe('2027-03-11');
    expect(fechaEditable('2027-03-10', ahora)).toBe('2027-03-10');
  });

  it('rechaza cualquier otra cosa', () => {
    expect(fechaEditable('2027-03-09', ahora)).toBeNull();
    expect(fechaEditable('2027-03-12', ahora)).toBeNull();
    expect(fechaEditable('hoy', ahora)).toBeNull();
    expect(fechaEditable(undefined, ahora)).toBeNull();
  });
});
```

`blisters.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { RepoEnMemoria } from '@/test/repo-en-memoria';
import { empezarBlister } from './blisters';

const ahora = new Date('2027-04-03T20:00:00-03:00');

describe('empezarBlister', () => {
  it('crea el blister y repetirlo no duplica', async () => {
    const repo = new RepoEnMemoria();
    repo.inicios = ['2027-03-07'];
    expect(await empezarBlister(repo, '2027-04-04', ahora)).toBeNull();
    expect(await empezarBlister(repo, '2027-04-04', ahora)).toBeNull();
    expect(repo.inicios).toEqual(['2027-03-07', '2027-04-04']);
  });

  it('no guarda nada si la fecha no es válida', async () => {
    const repo = new RepoEnMemoria();
    repo.inicios = ['2027-03-07'];
    expect(await empezarBlister(repo, '2027-03-20', ahora)).toMatch(/anterior/);
    expect(repo.inicios).toEqual(['2027-03-07']);
  });
});
```

- [ ] **Paso 2:** `npm test`. Esperado: FAIL.

- [ ] **Paso 3: Implementar**

`src/lib/casos/tomas.ts`:

```ts
import {
  armarBlister,
  elegirBlisters,
  finDeBlister,
  numeroDePastilla,
  sugerirInicio,
  type Blister,
} from '@/lib/dominio/blister';
import { ayerEnZona, hoyEnZona } from '@/lib/dominio/fechas';
import type { Repositorio } from '@/lib/repositorio';

export interface Estado {
  hoy: string;
  blister: Blister | null;
  proximo: string | null;
  inicioSugerido: string | null;
  ayerSinAnotar: { fecha: string; numero: number; enBlisterAnterior: boolean } | null;
}

export async function obtenerEstado(repo: Repositorio, ahora: Date): Promise<Estado> {
  const hoy = hoyEnZona(ahora);
  const ayer = ayerEnZona(ahora);
  const inicios = await repo.iniciosDeBlisters();
  const { visible, anterior, proximo } = elegirBlisters(inicios, hoy);

  const tomas = visible
    ? await repo.tomasEntre(ayer < visible ? ayer : visible, finDeBlister(visible))
    : [];
  const fechas = tomas.map((t) => t.fecha);

  const enVisible = visible && numeroDePastilla(visible, ayer);
  const enAnterior = anterior && numeroDePastilla(anterior, ayer);
  const numero = enVisible || enAnterior;

  return {
    hoy,
    blister: visible ? armarBlister(visible, fechas, hoy) : null,
    proximo,
    inicioSugerido: sugerirInicio(inicios, fechas, hoy),
    ayerSinAnotar:
      numero && !fechas.includes(ayer)
        ? { fecha: ayer, numero, enBlisterAnterior: !enVisible }
        : null,
  };
}

/** Solo se puede anotar o desmarcar hoy y ayer. */
export function fechaEditable(valor: unknown, ahora: Date): string | null {
  return valor === hoyEnZona(ahora) || valor === ayerEnZona(ahora) ? (valor as string) : null;
}

export async function marcarToma(repo: Repositorio, fecha: string, ahora: Date): Promise<void> {
  await repo.insertarToma(fecha, ahora);
}

export async function desmarcarToma(repo: Repositorio, fecha: string): Promise<void> {
  await repo.borrarToma(fecha);
}
```

`src/lib/casos/blisters.ts`:

```ts
import { validarInicio } from '@/lib/dominio/blister';
import { hoyEnZona } from '@/lib/dominio/fechas';
import type { Repositorio } from '@/lib/repositorio';

/** Devuelve el mensaje de error, o null si quedó creado. */
export async function empezarBlister(
  repo: Repositorio,
  inicio: unknown,
  ahora: Date,
): Promise<string | null> {
  const error = validarInicio(inicio, await repo.iniciosDeBlisters(), hoyEnZona(ahora));
  if (error) return error;
  await repo.crearBlister(inicio as string);
  return null;
}
```

En `tipos.ts`, borrar `export type Dia`.

`src/app/api/tomas/route.ts`: `manejar` recibe `accion: typeof marcarToma` y su cuerpo queda:

```ts
  if (!(await usuarioPermitido())) return noAutorizado();
  const body = await request.json().catch(() => null);
  const ahora = new Date();
  const fecha = fechaEditable(body?.fecha, ahora);
  if (!fecha) {
    return NextResponse.json({ error: 'Solo se puede anotar hoy o ayer' }, { status: 400 });
  }

  const repo = crearRepositorioSupabase();
  await accion(repo, fecha, ahora);
  return NextResponse.json(await obtenerEstado(repo, ahora));
```

`src/app/api/blisters/route.ts`:

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { empezarBlister } from '@/lib/casos/blisters';
import { obtenerEstado } from '@/lib/casos/tomas';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

export async function POST(request: NextRequest) {
  if (!(await usuarioPermitido())) return noAutorizado();
  const body = await request.json().catch(() => null);
  const repo = crearRepositorioSupabase();
  const ahora = new Date();
  const error = await empezarBlister(repo, body?.inicio, ahora);
  if (error) return NextResponse.json({ error }, { status: 400 });
  return NextResponse.json(await obtenerEstado(repo, ahora));
}
```

- [ ] **Paso 4:** `npm test`. Esperado: PASS. Sin commit todavía: sigue en la Tarea 4.

---

### Tarea 4: Pantalla

**Archivos:** crear `src/app/blister.tsx` y `src/app/nuevo-blister.tsx`; reemplazar `src/app/page.tsx`; modificar `src/app/globals.css`.

- [ ] **Paso 1:** leer en `node_modules/next/dist/docs/` la guía de componentes cliente (lo pide `AGENTS.md`).

- [ ] **Paso 2: `src/app/blister.tsx`**

```tsx
import { Fragment } from 'react';
import type { Blister, Pastilla } from '@/lib/dominio/blister';
import { formatearFechaLarga } from '@/lib/dominio/fechas';

const TEXTO_ESTADO = {
  tomada: 'tomada',
  'sin-anotar': 'sin anotar',
  pendiente: 'pendiente',
} as const;

const SIMBOLO = { tomada: '✓', 'sin-anotar': '!', pendiente: '' } as const;

interface Props {
  blister: Blister;
  ocupado: boolean;
  alTocar: (pastilla: Pastilla) => void;
}

export function VistaBlister({ blister, ocupado, alTocar }: Props) {
  return (
    <section className="blister" aria-label="Blister">
      {blister.dias.map((dia) => (
        <span key={dia} className="blister-dia">
          {dia}
        </span>
      ))}
      {blister.pastillas.map((p) => (
        <Fragment key={p.numero}>
          {p.numero === 25 && (
            <>
              <span className="blister-bajada" aria-hidden="true">
                ↴
              </span>
              <span className="blister-marca" aria-hidden="true">
                fucsia
              </span>
            </>
          )}
          <Celda pastilla={p} ocupado={ocupado} alTocar={alTocar} />
          {p.numero % 7 === 0 && p.numero < 28 && (
            <span className="blister-retorno" aria-hidden="true" />
          )}
        </Fragment>
      ))}
    </section>
  );
}

function Celda({ pastilla: p, ocupado, alTocar }: Omit<Props, 'blister'> & { pastilla: Pastilla }) {
  const clases = ['pastilla', p.activa ? 'activa' : 'placebo', p.estado, p.esHoy && 'hoy']
    .filter(Boolean)
    .join(' ');
  const etiqueta = `Pastilla ${p.numero}, ${formatearFechaLarga(p.fecha)}, ${TEXTO_ESTADO[p.estado]}`;
  return (
    <span className="blister-celda" style={{ gridColumn: ((p.numero - 1) % 7) + 1 }}>
      <span className="blister-numero" aria-hidden="true">
        {p.numero}
      </span>
      {p.tocable ? (
        <button
          className={clases}
          disabled={ocupado}
          aria-label={etiqueta}
          aria-pressed={p.estado === 'tomada'}
          onClick={() => alTocar(p)}
        >
          {SIMBOLO[p.estado]}
        </button>
      ) : (
        <span className={clases} role="img" aria-label={etiqueta}>
          {SIMBOLO[p.estado]}
        </span>
      )}
    </span>
  );
}
```

- [ ] **Paso 3: `src/app/nuevo-blister.tsx`**

```tsx
'use client';

import { useState } from 'react';
import { esFechaValida, formatearFechaLarga } from '@/lib/dominio/fechas';

interface Props {
  sugerido: string;
  ocupado: boolean;
  alEmpezar: (inicio: string) => void;
}

export function NuevoBlister({ sugerido, ocupado, alEmpezar }: Props) {
  const [inicio, setInicio] = useState(sugerido);
  const valida = esFechaValida(inicio);
  return (
    <form
      className="tarjeta"
      onSubmit={(e) => {
        e.preventDefault();
        alEmpezar(inicio);
      }}
    >
      <label className="campo">
        Primera pastilla
        <input type="date" required value={inicio} onChange={(e) => setInicio(e.target.value)} />
      </label>
      {valida && <p className="detalle">{formatearFechaLarga(inicio)}</p>}
      <button className="boton-principal" disabled={ocupado || !valida}>
        Empezar blister nuevo
      </button>
    </form>
  );
}
```

- [ ] **Paso 4: `src/app/page.tsx`**

```tsx
'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { Estado } from '@/lib/casos/tomas';
import { formatearFechaLarga } from '@/lib/dominio/fechas';
import { VistaBlister } from './blister';
import { NuevoBlister } from './nuevo-blister';

const enFrase = (fecha: string) => formatearFechaLarga(fecha).toLowerCase();

export default function Hoy() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const router = useRouter();

  const aplicarRespuesta = useCallback(
    async (respuesta: Response) => {
      if (respuesta.status === 401) {
        router.replace('/login');
        return;
      }
      if (!respuesta.ok) {
        setError('No se pudo cargar el estado.');
        return;
      }
      setEstado(await respuesta.json());
    },
    [router],
  );

  const cargar = useCallback(
    () =>
      fetch('/api/estado')
        .then(aplicarRespuesta)
        .catch(() => setError('No se pudo cargar el estado.')),
    [aplicarRespuesta],
  );

  useEffect(() => {
    void cargar();
    const alVolver = () => {
      if (document.visibilityState === 'visible') void cargar();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [cargar]);

  async function guardar(url: string, metodo: 'POST' | 'DELETE', datos: object) {
    setOcupado(true);
    setError(null);
    try {
      const respuesta = await fetch(url, {
        method: metodo,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      if (respuesta.status === 400) {
        setError((await respuesta.json()).error);
        await cargar();
        return;
      }
      if (!respuesta.ok) throw new Error();
      setEstado(await respuesta.json());
    } catch {
      setError('No se pudo guardar, probá de nuevo.');
      await cargar();
    } finally {
      setOcupado(false);
    }
  }

  const ayer = estado?.ayerSinAnotar;

  return (
    <main className="contenedor">
      <header className="encabezado">
        <h1>¿Tomaste la pasti?</h1>
        <Link href="/configuracion" aria-label="Configuración">
          ⚙️
        </Link>
      </header>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!estado && !error && <p className="fecha">Cargando…</p>}

      {estado && (
        <>
          <p className="fecha">{formatearFechaLarga(estado.hoy)}</p>

          {ayer && !ayer.enBlisterAnterior && (
            <p className="tarjeta aviso">
              Ayer no se anotó la {ayer.numero}. Tocala para anotarla.
            </p>
          )}
          {ayer?.enBlisterAnterior && (
            <section className="tarjeta aviso">
              <p>Ayer no se anotó la {ayer.numero}.</p>
              <button
                className="boton-secundario"
                disabled={ocupado}
                onClick={() => guardar('/api/tomas', 'POST', { fecha: ayer.fecha })}
              >
                Anotar la {ayer.numero} de ayer
              </button>
            </section>
          )}

          {estado.blister && (
            <>
              <VistaBlister
                blister={estado.blister}
                ocupado={ocupado}
                alTocar={(p) =>
                  guardar('/api/tomas', p.estado === 'tomada' ? 'DELETE' : 'POST', {
                    fecha: p.fecha,
                  })
                }
              />
              <p className="blister-fin">Termina el {enFrase(estado.blister.fin)}</p>
            </>
          )}

          {estado.proximo && (
            <p className="blister-fin">El próximo empieza el {enFrase(estado.proximo)}</p>
          )}
          {estado.inicioSugerido && (
            <NuevoBlister
              key={estado.inicioSugerido}
              sugerido={estado.inicioSugerido}
              ocupado={ocupado}
              alEmpezar={(inicio) => guardar('/api/blisters', 'POST', { inicio })}
            />
          )}
        </>
      )}
    </main>
  );
}
```

- [ ] **Paso 5: estilos.** Borrar `.tomada` y `.boton-texto` si `grep` confirma que ya no se usan. Agregar a `globals.css`:

```css
.blister {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  row-gap: 4px;
  padding: 12px 8px;
  background: #d9dade;
  border: 1px solid #bfc1c7;
  border-radius: 16px;
}
.blister-dia { background: #fff; color: #444; font-size: 0.8rem; text-align: center; padding: 4px 0; margin-bottom: 6px; }
.blister-celda { display: flex; flex-direction: column; align-items: center; position: relative; }
.blister-numero { font-size: 0.75rem; color: #2c2c2c; }
.blister-retorno { grid-column: 1 / -1; height: 8px; margin: 0 7%; border: solid #6b6d74; border-width: 0 1px 1px 0; position: relative; }
.blister-retorno::before { content: '▾'; position: absolute; left: -5px; bottom: -11px; font-size: 0.75rem; line-height: 1; color: #6b6d74; }
.blister-bajada { grid-column: 4; align-self: center; text-align: center; font-size: 1.4rem; color: #6b6d74; }
.blister-marca { grid-column: 1 / 4; align-self: center; padding-left: 8px; font-style: italic; color: #2c2c2c; }
.blister-fin { color: var(--gris); text-align: center; margin: 12px 0; }

.pastilla {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  padding: 0;
  border: 1.5px solid transparent;
  border-radius: 50%;
  font-size: 1.1rem;
  font-weight: 700;
}
.pastilla.activa { background: var(--rosa); color: #fff; }
.pastilla.placebo { background: #fff; border-color: #a9abb2; color: var(--alerta); }
.pastilla.tomada { background: #e9eaed; border: 1.5px dashed #85878f; color: #444; }
.pastilla.hoy { outline: 3px solid var(--texto); outline-offset: 2px; }
```

- [ ] **Paso 6:** `npm run typecheck && npm run lint && npm test && npm run build`. Esperado: todo sin errores.
- [ ] **Paso 7: Ver el componente.** Con un test temporal, renderizar `VistaBlister` con `renderToStaticMarkup` y datos inventados a un HTML en el scratchpad, y mirarlo a 375 px. Controlar la disposición contra la foto y que el "!" y el borde de hoy se vean bien. Borrar el test temporal.
- [ ] **Paso 8:** commit de las Tareas 3 y 4: `feat: pantalla principal con el blister`.

---

### Tarea 5: Base de producción

- [ ] **Paso 1:** el usuario corre `0002_blisters.sql` en el SQL Editor de Supabase.
- [ ] **Paso 2:** cargar el blister actual y sus tomas previas con la clave de servicio, con upsert para no pisar lo existente. Las fechas no se escriben en el repo.
- [ ] **Paso 3:** leer ambas tablas y confirmar que hay un blister y que sus tomas son las esperadas.

### Tarea 6: Publicar y comprobar

- [ ] **Paso 1:** `git push`. Vercel publica solo.
- [ ] **Paso 2:** comprobar que `/login` da 200, que `/api/estado` y `POST /api/blisters` sin sesión dan 401, y que el cron con secreto da 200.
- [ ] **Paso 3:** el usuario comprueba en el Android:
  - el blister completo hasta ayer;
  - tocar la de hoy la marca y volver a tocarla la desmarca;
  - lo mismo con la de ayer, dejándola tomada;
  - las anteriores y las futuras no responden.
- [ ] **Paso 4:** cierre con `finishing-development`, sin Confluence.
