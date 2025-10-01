/**
 * Service Worker for LifeSaver ID
 * Keeps the app working even when offline
 */

const CACHE_NAME = 'lifesaver-id-v1';
const essentialFiles = [
  '/',
  '/index.html',
  '/style.css',
  '/script.js',
  '/manifest.json',
  '/assets/icon.svg',
  '/assets/sos-alarm.mp3'
];

self.addEventListener('install', event => {
  // Store all critical files for offline use
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        return cache.addAll(essentialFiles);
      })
  );
  // Make this the active service worker right away
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  // Remove outdated caches
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  // Start controlling pages immediately
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => {
        // Use cached version if we have it (faster and works offline)
        if (response) {
          return response;
        }

        // Try to get it from the network
        return fetch(event.request).then(networkResponse => {
          // Save successful responses for next time
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
            return networkResponse;
          }

          // Make a copy for the cache
          const responseToCache = networkResponse.clone();

          caches.open(CACHE_NAME)
            .then(cache => {
              cache.put(event.request, responseToCache);
            });

          return networkResponse;
        }).catch(() => {
          // Network failed - show offline fallback
          if (event.request.mode === 'navigate') {
            return caches.match('/index.html');
          }

          // For other requests, show a simple offline message
          return new Response('Content not available offline', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'text/plain' }
          });
        });
      })
  );
});