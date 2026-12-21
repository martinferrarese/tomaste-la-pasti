import type { SuscripcionPush } from '@/lib/dominio/tipos';
import { enviarATodas, type EnviarPush } from '@/lib/push/enviar';
import { MENSAJES } from '@/lib/push/mensajes';
import type { Repositorio } from '@/lib/repositorio';

export function parsearSuscripcion(body: unknown): SuscripcionPush | null {
  if (typeof body !== 'object' || body === null) return null;
  const { endpoint, keys } = body as {
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
  };
  if (
    typeof endpoint !== 'string' ||
    typeof keys?.p256dh !== 'string' ||
    typeof keys?.auth !== 'string'
  ) {
    return null;
  }
  return { endpoint, p256dh: keys.p256dh, auth: keys.auth };
}

export async function enviarPrueba(repo: Repositorio, enviar: EnviarPush, userId: string) {
  const suscripciones = await repo.suscripciones(userId);
  if (suscripciones.length === 0) return null;
  return enviarATodas(suscripciones, MENSAJES.prueba, enviar, (e) => repo.borrarSuscripcion(e));
}
