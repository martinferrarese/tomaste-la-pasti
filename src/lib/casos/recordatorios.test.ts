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
});
