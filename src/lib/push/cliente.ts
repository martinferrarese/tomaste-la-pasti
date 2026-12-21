export function claveABytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const relleno = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + relleno).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

export function soportaPush(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;
}

export async function notificacionesActivas(): Promise<boolean> {
  if (!soportaPush() || Notification.permission !== 'granted') return false;
  const registro = await navigator.serviceWorker.ready;
  return (await registro.pushManager.getSubscription()) !== null;
}

export async function activarNotificaciones(): Promise<void> {
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') throw new Error('No se dio permiso para mostrar notificaciones.');
  const registro = await navigator.serviceWorker.ready;
  const suscripcion = await registro.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: claveABytes(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
  });
  const respuesta = await fetch('/api/push/suscripcion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(suscripcion.toJSON()),
  });
  if (!respuesta.ok) throw new Error('No se pudo guardar la suscripción.');
}
