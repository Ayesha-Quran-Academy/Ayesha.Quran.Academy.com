import { initializeApp } from 'firebase/app';
import { getMessaging, onBackgroundMessage } from 'firebase/messaging/sw';
import { clientsClaim } from 'workbox-core';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';
import firebaseConfig from '../firebase-applet-config.json';

interface SwPreCacheEntry {
  url: string;
  revision: string | null;
}

interface SwWindowClient {
  url: string;
  focused?: boolean;
  focus: () => Promise<SwWindowClient>;
  navigate?: (url: string) => Promise<SwWindowClient | null>;
}

interface SwNotificationLike {
  data?: {
    url?: string;
    bookingId?: string;
    FCM_MSG?: {
      data?: {
        url?: string;
        bookingId?: string;
      };
    };
  };
  close: () => void;
}

interface SwGlobalScope {
  __WB_MANIFEST: Array<SwPreCacheEntry | string>;
  skipWaiting: () => Promise<void>;
  registration: ServiceWorkerRegistration;
  clients: {
    matchAll: (opts: { type: 'window'; includeUncontrolled: boolean }) => Promise<SwWindowClient[]>;
    openWindow: (url: string) => Promise<SwWindowClient | null>;
  };
  addEventListener: (
    type: string,
    listener: (event: {
      notification: SwNotificationLike;
      waitUntil: (promise: Promise<unknown>) => void;
    }) => void
  ) => void;
}

const swSelf = self as unknown as SwGlobalScope;

void swSelf.skipWaiting();
clientsClaim();

const precacheManifest = (self as unknown as SwGlobalScope).__WB_MANIFEST || [];
precacheAndRoute(precacheManifest);
cleanupOutdatedCaches();

const hasIndexHtml = precacheManifest.some((entry) =>
  typeof entry === 'string' ? entry.endsWith('index.html') : entry.url.endsWith('index.html')
);

if (hasIndexHtml) {
  registerRoute(
    new NavigationRoute(createHandlerBoundToURL('index.html'), {
      denylist: [/\/downloads\/.*\.apk$/i],
    })
  );
}

registerRoute(
  ({ url }) => url.origin === 'https://fonts.googleapis.com',
  new CacheFirst({
    cacheName: 'google-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

registerRoute(
  ({ url }) => url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'gstatic-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

registerRoute(
  ({ url }) => url.origin === 'https://api.quran.com',
  new StaleWhileRevalidate({
    cacheName: 'quran-api-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 60,
        maxAgeSeconds: 60 * 60 * 24 * 14,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

// Initialize Firebase Cloud Messaging in Service Worker for background Admin booking alerts
try {
  const firebaseApp = initializeApp(firebaseConfig);
  const messaging = getMessaging(firebaseApp);

  onBackgroundMessage(messaging, (payload) => {
    const data = payload.data || {};
    const title = payload.notification?.title || data.title || '🎉 New Free Trial Booking!';
    const body =
      payload.notification?.body ||
      data.body ||
      'A new student has requested a 3-day free trial class.';
    const bookingId = data.bookingId || '';
    const scopeUrl = swSelf.registration?.scope || '/';
    const defaultTarget = new URL('./admin?tab=bookings', scopeUrl).href;
    const targetUrl = data.url
      ? new URL(data.url.replace(/^\//, './'), scopeUrl).href
      : bookingId
      ? `${defaultTarget}&booking=${encodeURIComponent(bookingId)}`
      : defaultTarget;

    const iconUrl = new URL('./pwa-192x192.png', scopeUrl).href;

    return swSelf.registration.showNotification(title, {
      body,
      icon: iconUrl,
      badge: iconUrl,
      tag: bookingId ? `booking_${bookingId}` : 'ayesha_booking_alert',
      renotify: true,
      requireInteraction: true,
      silent: false,
      vibrate: [200, 100, 200, 100, 300],
      data: {
        bookingId,
        url: targetUrl,
      },
    } as NotificationOptions);
  });
} catch {
  // Ignore FCM SW init issues in unsupported contexts (e.g., non-HTTPS non-localhost)
}

swSelf.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const scopeUrl = swSelf.registration?.scope || '/';
  const rawUrl =
    event.notification.data?.url ||
    event.notification.data?.FCM_MSG?.data?.url ||
    './admin?tab=bookings';
  const targetUrl = rawUrl.startsWith('http')
    ? rawUrl
    : new URL(rawUrl.replace(/^\//, './'), scopeUrl).href;

  event.waitUntil(
    (async () => {
      const windowClients = await swSelf.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of windowClients) {
        if (client.url.startsWith(scopeUrl) && 'focus' in client) {
          if (client.navigate) {
            await client.navigate(targetUrl).catch(() => null);
          }
          await client.focus();
          return;
        }
      }

      if (swSelf.clients.openWindow) {
        await swSelf.clients.openWindow(targetUrl);
      }
    })()
  );
});
