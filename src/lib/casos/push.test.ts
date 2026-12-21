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
