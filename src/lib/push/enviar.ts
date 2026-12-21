import type { SuscripcionPush } from '@/lib/dominio/tipos';
import type { MensajePush } from './mensajes';

export type EnviarPush = (suscripcion: SuscripcionPush, payload: string) => Promise<void>;

export async function enviarATodas(
  suscripciones: SuscripcionPush[],
  mensaje: MensajePush,
  enviar: EnviarPush,
  borrarSuscripcion: (endpoint: string) => Promise<void>,
): Promise<{ exitosos: number; fallidos: number }> {
  const payload = JSON.stringify(mensaje);
  let exitosos = 0;
  let fallidos = 0;
  for (const suscripcion of suscripciones) {
    try {
      await enviar(suscripcion, payload);
      exitosos++;
    } catch (error) {
      fallidos++;
      const statusCode = (error as { statusCode?: number }).statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await borrarSuscripcion(suscripcion.endpoint);
      } else {
        console.error('Falló el envío de push', statusCode, error);
      }
    }
  }
  return { exitosos, fallidos };
}
