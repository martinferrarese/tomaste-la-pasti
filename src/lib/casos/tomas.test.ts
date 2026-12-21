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
