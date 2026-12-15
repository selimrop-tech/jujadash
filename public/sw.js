// Service worker: shows push notifications even when the site is closed.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'JujaDash', { body: d.body || '', icon: '/icon.svg', data: { link: d.link || '/' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.openWindow((e.notification.data && e.notification.data.link) || '/'));
});
