import { version } from '$app/environment';
import { assets, immutable } from '$app/manifest';
import { self } from '$app/service-worker';

const CACHE = `urna-abierta-${version}`;
const inScope = (path: string) => new URL(path.replace(/^\//, ''), self.registration.scope).href;
const SHELL = inScope('index.html');
const API = inScope('api/');
const FILES = [...immutable, ...assets].map((file) => inScope(file.path));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([...FILES, SHELL])));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('urna-abierta-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// A new version waits while the app is open, until the person accepts it. With every window closed the browser turns it
// on by itself, so the server is not updated while people vote: «urna actualizar» asks first.
self.addEventListener('message', (event) => {
  if (event.data === 'update-now') void self.skipWaiting();
});

// Woken by the server, with the app closed: the message comes empty, so this says only that there is something, and the
// app asks what on opening. A browser takes the permission away from an app that is woken and shows nothing.
// The words are the ones the app left, in the person's language.
self.addEventListener('push', (event) => {
  event.waitUntil(
    caches
      .open('urna-notas')
      .then((notes) => notes.match('aviso'))
      .then((note) => note?.json() as Promise<{ title: string; body: string }> | undefined)
      .catch(() => undefined)
      .then((words) => {
        // One at a time, and it rings again if another comes: the count is in the app.
        const options: NotificationOptions & { renotify: boolean } = { body: words?.body, icon: inScope('icon-192.png'), tag: 'aviso', renotify: true, requireInteraction: true };
        return self.registration.showNotification(words?.title ?? 'Urna Abierta', options);
      }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((window) => window.url.startsWith(self.registration.scope));
      return open ? open.focus() : self.clients.openWindow(self.registration.scope);
    }),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.url.startsWith(API)) {
    // The fonts of a party's theme: their address never changes, and they have to be there with no signal.
    if (request.url.startsWith(`${API}theme-fonts/`)) {
      event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request)));
    }
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith(caches.match(SHELL).then((cached) => cached ?? fetch(request)));
    return;
  }
  event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request)));
});
