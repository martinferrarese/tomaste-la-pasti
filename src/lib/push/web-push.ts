import webpush from 'web-push';
import type { EnviarPush } from './enviar';

let configurado = false;

export const enviarConWebPush: EnviarPush = async (suscripcion, payload) => {
  if (!configurado) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT!,
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      process.env.VAPID_PRIVATE_KEY!,
    );
    configurado = true;
  }
  await webpush.sendNotification(
    { endpoint: suscripcion.endpoint, keys: { p256dh: suscripcion.p256dh, auth: suscripcion.auth } },
    payload,
    { TTL: 60 * 60 * 12, urgency: 'high' },
  );
};
