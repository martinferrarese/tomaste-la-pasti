# Marcado instantáneo: plan de implementación

> **Para workers agénticos:** SUB-SKILL REQUERIDO: usar executing-plans (modo subagente o inline). Los pasos usan checkbox (`- [ ]`). **Proyecto personal:** cada tarea termina con su commit en `main`, sin Jira ni Confluence. Vercel publica con cada push: pushear recién en la Tarea 4.

**Objetivo:** que la pastilla cambie al tocarla, y que guardar y abrir la app tarden menos.

**Spec:** `docs/specs/2026-12-29-marcado-instantaneo-design.md`

**Arquitectura:** la pantalla muestra el último estado del servidor con los toques sin confirmar aplicados encima. Una cola sin React los envía de a uno. En el servidor, la sesión se verifica localmente y se guarda y lee en paralelo, con la función en la misma región que la base.

**Stack:** Next.js 16, React 19, Supabase, Vitest. Sin dependencias nuevas.

**Commits:** `{tipo}: {descripción}` con trailer `Assisted-by: Claude Code`.

**Privacidad:** el repo es público. Las fechas de tests y documentos son inventadas.

## Mapa de archivos

| Archivo | Cambio |
|---|---|
| `src/lib/casos/estado-optimista.ts` y test | Nuevo: aplica toques a un `Estado` |
| `src/lib/casos/guardado.ts` y test | Nuevo: cola de toques |
| `src/lib/casos/tomas.ts` y test, `src/app/api/tomas/route.ts` | Guardar y leer en paralelo |
| `src/lib/auth.ts`, `src/proxy.ts` | `getClaims()` |
| `vercel.json`, `docs/setup.md` | Región |
| `src/app/usar-estado.ts` | Nuevo: hook con la red y los errores |
| `src/app/page.tsx`, `blister.tsx`, `globals.css` | Pantalla |

---

### Tarea 1: Servidor

- [ ] **Paso 1: Test que falla**, en `src/lib/casos/tomas.test.ts`, dentro de `describe('obtenerEstado')`:

```ts
  it('espera la escritura en curso antes de leer las tomas', async () => {
    const ahora = alas20('2027-03-10');
    const escritura = new Promise<void>((listo) => setTimeout(listo, 5)).then(() =>
      marcarToma(repo, '2027-03-10', ahora),
    );
    const estado = await obtenerEstado(repo, ahora, escritura);
    expect(estado.blister?.pastillas[3].estado).toBe('tomada');
  });

  it('si la escritura falla, falla', async () => {
    const escritura = Promise.reject(new Error('sin base'));
    await expect(obtenerEstado(repo, alas20('2027-03-10'), escritura)).rejects.toThrow('sin base');
  });
```

- [ ] **Paso 2: `tomas.ts`**: firma y lectura de inicios

```ts
/** `escritura`: guardado en curso; las tomas se leen recién cuando termina. */
export async function obtenerEstado(
  repo: Repositorio,
  ahora: Date,
  escritura?: Promise<void>,
): Promise<Estado> {
  const hoy = hoyEnZona(ahora);
  const ayer = ayerEnZona(ahora);
  const [inicios] = await Promise.all([repo.iniciosDeBlisters(), escritura]);
```

- [ ] **Paso 3: `api/tomas/route.ts`**: reemplazar `await accion(...)` y el `return` por

```ts
  return NextResponse.json(await obtenerEstado(repo, ahora, accion(repo, fecha, ahora)));
```

- [ ] **Paso 4: Sesión.** En `auth.ts`:

```ts
  // Verifica la firma del token acá mismo, sin viajar a Supabase.
  const { data } = await supabase.auth.getClaims();
  if (!data || !emailPermitido(data.claims.email, process.env.ALLOWED_EMAILS)) return null;
  return { id: data.claims.sub };
```

En `proxy.ts`, reemplazar `getUser()`; `!user` pasa a `!data` y `user.email` a `data.claims.email`:

```ts
  // Refresca la sesión si hace falta (no quitar).
  const { data } = await supabase.auth.getClaims();
```

- [ ] **Paso 5: Región.** Crear `vercel.json`:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "regions": ["pdx1"]
}
```

En `docs/setup.md`, punto 1 de Supabase: `Región: West US (Oregon), \`us-west-2\`. Si se elige otra, cambiar \`regions\` en \`vercel.json\` por la de Vercel más cercana: la app consulta la base varias veces por pedido.`

- [ ] **Paso 6:** `npm test`, `npx tsc --noEmit`, `npm run lint`. **Commit** `perf: menos viajes a la base y app en su misma región`

### Tarea 2: Toques sin confirmar y cola

- [ ] **Paso 1: Tests**, `src/lib/casos/estado-optimista.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { RepoEnMemoria } from '@/test/repo-en-memoria';
import { aplicarToques } from './estado-optimista';
import { obtenerEstado } from './tomas';

const INICIO = '2027-03-07';
const HOY = '2027-03-10';
const AYER = '2027-03-09';

async function estadoDe(hoy: string, tomadas: string[] = [], inicios = [INICIO]) {
  const repo = new RepoEnMemoria();
  repo.inicios = inicios;
  const ahora = new Date(`${hoy}T20:00:00-03:00`);
  for (const f of tomadas) await repo.insertarToma(f, ahora);
  return obtenerEstado(repo, ahora);
}

describe('aplicarToques', () => {
  it('sin toques devuelve el mismo estado', async () => {
    const estado = await estadoDe(HOY);
    expect(aplicarToques(estado, {})).toBe(estado);
  });

  it.each([
    ['marcar hoy', HOY, [], true],
    ['desmarcar hoy', HOY, [HOY], false],
    ['marcar ayer', AYER, [], true],
    ['desmarcar ayer', AYER, [AYER], false],
  ])('%s da lo mismo que responderá el servidor', async (_, fecha, antes, tomada) => {
    const despues = tomada ? [...antes, fecha] : antes.filter((f) => f !== fecha);
    expect(aplicarToques(await estadoDe(HOY, antes), { [fecha]: tomada })).toEqual(
      await estadoDe(HOY, despues),
    );
  });

  it('anota la 28 del blister anterior', async () => {
    const inicios = [INICIO, '2027-04-04'];
    const estado = await estadoDe('2027-04-04', [], inicios);
    expect(estado.ayerSinAnotar?.enBlisterAnterior).toBe(true);
    expect(aplicarToques(estado, { '2027-04-03': true })).toEqual(
      await estadoDe('2027-04-04', ['2027-04-03'], inicios),
    );
  });
});
```

`src/lib/casos/guardado.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { crearGuardado } from './guardado';
import type { Estado } from './tomas';

const HOY = '2027-03-10';
const AYER = '2027-03-09';
const respuesta = (hoy: string) => ({ hoy }) as Estado;
const vaciar = () => new Promise((listo) => setTimeout(listo, 0));

describe('crearGuardado', () => {
  let pedidos: {
    fecha: string;
    tomada: boolean;
    responder: (e: Estado) => void;
    fallar: (e: Error) => void;
  }[];
  let alCambiar: ReturnType<typeof vi.fn>;
  let alConfirmar: ReturnType<typeof vi.fn>;
  let alFallar: ReturnType<typeof vi.fn>;
  let guardado: ReturnType<typeof crearGuardado>;

  beforeEach(() => {
    pedidos = [];
    alCambiar = vi.fn();
    alConfirmar = vi.fn();
    alFallar = vi.fn();
    guardado = crearGuardado({
      enviar: (fecha, tomada) =>
        new Promise((responder, fallar) => pedidos.push({ fecha, tomada, responder, fallar })),
      alCambiar,
      alConfirmar,
      alFallar,
    });
  });

  it('muestra el toque en el momento y lo saca al confirmarse', async () => {
    guardado.tocar(HOY, true);
    expect(alCambiar).toHaveBeenLastCalledWith({ [HOY]: true });
    pedidos[0].responder(respuesta('a'));
    await vaciar();
    expect(alConfirmar).toHaveBeenCalledWith(respuesta('a'));
    expect(alCambiar).toHaveBeenLastCalledWith({});
  });

  it('con toques seguidos envía de a uno y termina en el último', async () => {
    guardado.tocar(HOY, true);
    guardado.tocar(HOY, false);
    expect(pedidos).toHaveLength(1);
    pedidos[0].responder(respuesta('a'));
    await vaciar();
    expect(alCambiar).toHaveBeenLastCalledWith({ [HOY]: false });
    expect(pedidos.map((p) => p.tomada)).toEqual([true, false]);
    pedidos[1].responder(respuesta('b'));
    await vaciar();
    expect(alCambiar).toHaveBeenLastCalledWith({});
  });

  it('no reenvía si el último toque coincide con lo guardado', async () => {
    guardado.tocar(HOY, true);
    guardado.tocar(HOY, false);
    guardado.tocar(HOY, true);
    pedidos[0].responder(respuesta('a'));
    await vaciar();
    expect(pedidos).toHaveLength(1);
    expect(alCambiar).toHaveBeenLastCalledWith({});
  });

  it('si falla descarta ese toque, avisa y sigue con el otro', async () => {
    guardado.tocar(HOY, true);
    guardado.tocar(AYER, true);
    const error = new Error('red');
    pedidos[0].fallar(error);
    await vaciar();
    expect(alFallar).toHaveBeenCalledWith(error);
    expect(alCambiar).toHaveBeenLastCalledWith({ [AYER]: true });
    expect(pedidos[1]).toMatchObject({ fecha: AYER, tomada: true });
    pedidos[1].responder(respuesta('b'));
    await vaciar();
    expect(alCambiar).toHaveBeenLastCalledWith({});
  });

  it('cambia de versión al enviar y al terminar', async () => {
    const inicial = guardado.version();
    guardado.tocar(HOY, true);
    const enCurso = guardado.version();
    expect(enCurso).not.toBe(inicial);
    pedidos[0].responder(respuesta('a'));
    await vaciar();
    expect(guardado.version()).not.toBe(enCurso);
  });
});
```

- [ ] **Paso 2:** correr `npm test`. Esperado: FAIL, no existen los módulos.

- [ ] **Paso 3: `src/lib/casos/estado-optimista.ts`**

```ts
import { diaAnterior } from '@/lib/dominio/fechas';
import type { Estado } from './tomas';

/** Toques todavía sin confirmar: fecha → si quedó tomada. */
export type Toques = Record<string, boolean>;

/** El estado como va a quedar cuando se guarden los toques. */
export function aplicarToques(estado: Estado, toques: Toques): Estado {
  if (Object.keys(toques).length === 0) return estado;
  const { hoy, blister } = estado;
  const ayer = diaAnterior(hoy);

  let ayerSinAnotar = estado.ayerSinAnotar;
  if (toques[ayer] === true) ayerSinAnotar = null;
  if (toques[ayer] === false) {
    const pastilla = blister?.pastillas.find((p) => p.fecha === ayer);
    if (pastilla) {
      ayerSinAnotar = { fecha: ayer, numero: pastilla.numero, enBlisterAnterior: false };
    }
  }

  return {
    ...estado,
    ayerSinAnotar,
    blister: blister && {
      ...blister,
      pastillas: blister.pastillas.map((p) => {
        const tomada = toques[p.fecha];
        if (tomada === undefined) return p;
        return { ...p, estado: tomada ? 'tomada' : p.fecha < hoy ? 'sin-anotar' : 'pendiente' };
      }),
    },
  };
}
```

- [ ] **Paso 4: `src/lib/casos/guardado.ts`**

```ts
import type { Toques } from './estado-optimista';
import type { Estado } from './tomas';

interface Opciones {
  enviar: (fecha: string, tomada: boolean) => Promise<Estado>;
  alCambiar: (toques: Toques) => void;
  alConfirmar: (estado: Estado) => void;
  alFallar: (error: unknown) => void;
}

/** Cola de toques: los envía de a uno y, por fecha, solo el último elegido. */
export function crearGuardado({ enviar, alCambiar, alConfirmar, alFallar }: Opciones) {
  const pendientes = new Map<string, boolean>();
  let enviando = false;
  let version = 0;

  const avisar = () => alCambiar(Object.fromEntries(pendientes));

  async function procesar() {
    if (enviando) return;
    enviando = true;
    for (let siguiente; (siguiente = pendientes.entries().next().value); ) {
      const [fecha, tomada] = siguiente;
      version++;
      try {
        const estado = await enviar(fecha, tomada);
        version++;
        if (pendientes.get(fecha) === tomada) pendientes.delete(fecha);
        alConfirmar(estado);
      } catch (error) {
        version++; // antes de avisar: alFallar puede recargar
        pendientes.delete(fecha);
        alFallar(error);
      }
      avisar();
    }
    enviando = false;
  }

  return {
    tocar(fecha: string, tomada: boolean) {
      pendientes.set(fecha, tomada);
      avisar();
      void procesar();
    },
    /** Cambia con cada envío: sirve para descartar lecturas que quedaron viejas. */
    version: () => version,
  };
}
```

- [ ] **Paso 5:** `npm test`, tipos y lint. **Commit** `feat: cola de toques y estado optimista`

### Tarea 3: Pantalla

Antes de escribir, leer `node_modules/next/dist/docs/` sobre componentes de cliente y navegación.

- [ ] **Paso 1: `src/app/usar-estado.ts`**

```ts
'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { aplicarToques, type Toques } from '@/lib/casos/estado-optimista';
import { crearGuardado } from '@/lib/casos/guardado';
import type { Estado } from '@/lib/casos/tomas';

const ESPERA_MAXIMA_MS = 15_000;
const AVISO_GUARDANDO_MS = 1_000;
const NO_SE_GUARDO = 'No se pudo guardar, probá de nuevo.';

class SesionVencida extends Error {}
/** Error del servidor con un mensaje para mostrar. */
class Rechazado extends Error {}

async function pedir(url: string, metodo = 'GET', datos?: object): Promise<Estado> {
  const respuesta = await fetch(url, {
    method: metodo,
    ...(datos && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
      keepalive: true, // que termine aunque se cierre la app
    }),
    signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
  });
  if (respuesta.status === 401) throw new SesionVencida();
  if (respuesta.status === 400) throw new Rechazado((await respuesta.json()).error);
  if (!respuesta.ok) throw new Error(`Respuesta ${respuesta.status}`);
  return respuesta.json();
}

interface Acciones {
  tocar: (fecha: string, tomada: boolean) => void;
  empezarBlister: (inicio: string) => Promise<void>;
}

export function usarEstado() {
  const router = useRouter();
  const [confirmado, setConfirmado] = useState<Estado | null>(null);
  const [toques, setToques] = useState<Toques>({});
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [demorado, setDemorado] = useState(false);
  const acciones = useRef<Acciones | null>(null);

  useEffect(() => {
    function alFallar(e: unknown) {
      if (e instanceof SesionVencida) {
        router.replace('/login');
        return;
      }
      setError(e instanceof Rechazado ? e.message : NO_SE_GUARDO);
      // Si la recarga también falla, queda el mensaje de arriba.
      cargar().catch(() => {});
    }

    const guardado = crearGuardado({
      enviar: (fecha, tomada) => pedir('/api/tomas', tomada ? 'POST' : 'DELETE', { fecha }),
      alCambiar: setToques,
      alConfirmar: setConfirmado,
      alFallar,
    });

    async function cargar() {
      const version = guardado.version();
      const estado = await pedir('/api/estado');
      if (version === guardado.version()) setConfirmado(estado);
    }

    function refrescar() {
      cargar().catch((e) => {
        if (e instanceof SesionVencida) router.replace('/login');
        else setError('No se pudo cargar el estado.');
      });
    }

    acciones.current = {
      tocar(fecha, tomada) {
        setError(null);
        guardado.tocar(fecha, tomada);
      },
      async empezarBlister(inicio) {
        setCreando(true);
        setError(null);
        const version = guardado.version();
        try {
          const estado = await pedir('/api/blisters', 'POST', { inicio });
          if (version === guardado.version()) setConfirmado(estado);
          else refrescar();
        } catch (e) {
          alFallar(e);
        } finally {
          setCreando(false);
        }
      },
    };

    refrescar();
    const alVolver = () => {
      if (document.visibilityState === 'visible') refrescar();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [router]);

  const pendiente = Object.keys(toques).length > 0;
  useEffect(() => {
    if (!pendiente) return;
    const reloj = setTimeout(() => setDemorado(true), AVISO_GUARDANDO_MS);
    return () => {
      clearTimeout(reloj);
      setDemorado(false);
    };
  }, [pendiente]);

  const estado = useMemo(
    () => confirmado && aplicarToques(confirmado, toques),
    [confirmado, toques],
  );

  return {
    estado,
    error,
    guardando: demorado,
    ocupado: creando || pendiente,
    tocar: (fecha: string, tomada: boolean) => acciones.current?.tocar(fecha, tomada),
    empezarBlister: (inicio: string) => void acciones.current?.empezarBlister(inicio),
  };
}
```

- [ ] **Paso 2: `page.tsx`**: quitar los `useState`, `useCallback`, `useEffect`, `aplicarRespuesta`, `cargar` y `guardar`, con sus imports, y usar

```tsx
  const { estado, error, guardando, ocupado, tocar, empezarBlister } = usarEstado();
```

- Botón de la 28: sin `disabled`, `onClick={() => tocar(ayer.fecha, true)}`.
- `VistaBlister`: sin `ocupado`, `alTocar={(p) => tocar(p.fecha, p.estado !== 'tomada')}`.
- Debajo de `VistaBlister`: `<p className="guardando" role="status">{guardando && 'Guardando…'}</p>`.
- `NuevoBlister`: `alEmpezar={empezarBlister}`, conserva `ocupado`.

- [ ] **Paso 3: `blister.tsx`**: quitar la prop `ocupado` y el `disabled`.

- [ ] **Paso 4: `globals.css`**

```css
.guardando { min-height: 1.2em; margin: 8px 0 0; font-size: 0.85rem; line-height: 1.2; text-align: center; color: var(--gris); }
```

y agregar `touch-action: manipulation;` a la regla `button`, para que dos toques rápidos no hagan zoom.

- [ ] **Paso 5: Verificar** tests, tipos, lint y build. En el navegador, con una vista previa temporal fuera de git y `/api` simulada con demora: cambio inmediato, "Guardando…" pasado 1 s, vuelta atrás si falla y toques rápidos. Quitar la vista previa.

- [ ] **Paso 6: Commit** `feat: marcar la pastilla al instante`

### Tarea 4: Publicar

- [ ] **Paso 1:** revisar que el diff no tenga claves ni fechas reales. Pushear y esperar el deploy.
- [ ] **Paso 2:** comprobar `/login` 200, `/api/estado` sin sesión 401 y cron con clave 200. Repetir la medición del cron (mediana de 12 pedidos) y compararla con 620 ms. La región debe figurar como `pdx1` en `x-vercel-id`.
- [ ] **Paso 3:** el usuario prueba en su Android: entrar con Google, marcar, desmarcar, tocar rápido y tocar en modo avión.
