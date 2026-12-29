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
