self.addEventListener('push', (event) => {
  const datos = event.data
    ? event.data.json()
    : { titulo: '¿Tomaste la pasti?', cuerpo: '', insistente: false };

  event.waitUntil(
    self.registration.showNotification(datos.titulo, {
      body: datos.cuerpo,
      icon: '/icono/192',
      badge: '/icono/192',
      requireInteraction: Boolean(datos.insistente),
      vibrate: datos.insistente ? [400, 200, 400, 200, 800] : [200],
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const abierta = ventanas.find((v) => 'focus' in v);
      if (abierta) return abierta.focus();
      return self.clients.openWindow('/');
    })(),
  );
});
