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
