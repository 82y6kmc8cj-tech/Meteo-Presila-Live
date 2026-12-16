// Service Worker for Meteo Presila Live PWA
const CACHE_NAME = 'meteo-presila-cache-v4';
const PRECACHE_URLS = [
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png'
];

const isDevHost = () => {
  const host = self.location?.hostname || '';
  return host === 'localhost' || host === '127.0.0.1' || host.startsWith('ais-dev-');
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    (isDevHost()
      ? Promise.resolve()
      : caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (isDevHost() || cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return;
  }

  // In ambiente dev/preview Vite non intercettare né cachare mai gli script o chunk HMR/ESM
  if (isDevHost()) {
    return;
  }

  const reqUrl = event.request.url;

  // Bypass completo per asset interni di Vite, moduli dev e Service Worker stesso
  const isViteOrDevAsset =
    reqUrl.includes('/node_modules/') ||
    reqUrl.includes('/@vite/') ||
    reqUrl.includes('/@fs/') ||
    reqUrl.includes('/@id/') ||
    reqUrl.includes('/@react-refresh') ||
    reqUrl.includes('/src/') ||
    reqUrl.includes('/sw.js') ||
    reqUrl.includes('?v=');

  if (isViteOrDevAsset) {
    return;
  }

  // STRATEGIA NETWORK-ONLY (Bypass completo della cache del Service Worker):
  // Non memorizzare né servire mai da cache:
  // - Tutte le chiamate API (/api/)
  // - Open-Meteo (alta risoluzione, ensemble, sinottico)
  // - Chiamate PWS telemetriche (Weathercloud, Wunderground, LineaMeteo)
  // - Chiamate con parametri di cache-busting (_t, t, nocache)
  // - Previsioni, bollettini e nowcast
  const isDynamicWeather =
    reqUrl.includes('/api/') ||
    reqUrl.includes('open-meteo.com') ||
    reqUrl.includes('weathercloud') ||
    reqUrl.includes('wunderground') ||
    reqUrl.includes('lineameteo') ||
    reqUrl.includes('_t=') ||
    reqUrl.includes('t=') ||
    reqUrl.includes('nocache') ||
    reqUrl.includes('forecast') ||
    reqUrl.includes('bulletin') ||
    reqUrl.includes('nowcast');

  if (isDynamicWeather) {
    return; // Lascia che il browser esegua la fetch diretta da rete senza cache SW
  }

  // Network first, falling back to cache
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const responseToCache = response.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache))
          );
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          if (event.request.mode === 'navigate') {
            return caches.match('/index.html');
          }
        });
      })
  );
});

// Push notification received
self.addEventListener('push', (event) => {
  let data = {
    title: 'Allerta Meteo Casole Bruzio',
    body: 'Attenzione: condizioni meteorologiche critiche rilevate nella Presila.',
    icon: '/icon-192.png',
    badge: '/favicon.png',
    tag: 'meteo-casole-alert',
    url: '/'
  };

  if (event.data) {
    try {
      const payload = event.data.json();
      data = { ...data, ...payload };
    } catch (e) {
      data.body = event.data.text() || data.body;
    }
  }

  const isBulletin = (data.tab === 'bulletin' || data.tag?.includes('bulletin'));

  const options = {
    body: data.body,
    icon: data.icon || '/icon-192.png',
    badge: data.badge || '/favicon.png',
    tag: data.tag || (isBulletin ? 'meteo-casole-evening-bulletin' : 'meteo-casole-alert'),
    vibrate: [250, 100, 250, 100, 400],
    data: {
      url: data.url || (isBulletin ? '/#tab=bulletin' : '/'),
      tab: data.tab || (isBulletin ? 'bulletin' : 'live')
    },
    actions: data.actions || (isBulletin ? [
      { action: 'open_bulletin', title: 'Previsioni & Bollettino Presila' }
    ] : [
      { action: 'open_live', title: 'Stazione Live' },
      { action: 'open_radar', title: 'Radar Sud' }
    ])
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Notification click handling
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const action = event.action;
  let targetTab = 'live';

  if (action === 'open_bulletin') {
    targetTab = 'bulletin';
  } else if (action === 'open_radar') {
    targetTab = 'radar';
  } else if (action === 'open_live') {
    targetTab = 'live';
  } else if (event.notification.data?.tab) {
    targetTab = event.notification.data.tab;
  }

  const targetSection = event.notification.data?.section || (targetTab === 'bulletin' ? 'bollettino-domani' : null);
  const targetUrl = targetSection ? `/#tab=${targetTab}&section=${targetSection}` : `/#tab=${targetTab}`;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          // Post message to client to switch tab and focus section
          client.postMessage({ type: 'NAVIGATE_TAB', tab: targetTab, section: targetSection });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

// Background sync for scheduled periodic triggers
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'evening-bulletin-sync') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        clientList.forEach((client) => {
          client.postMessage({ type: 'TRIGGER_EVENING_BULLETIN_CHECK' });
        });
      })
    );
  }
});
