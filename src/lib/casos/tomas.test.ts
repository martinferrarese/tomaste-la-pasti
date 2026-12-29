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
