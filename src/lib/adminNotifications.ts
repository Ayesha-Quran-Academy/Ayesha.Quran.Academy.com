import { TrialBooking } from '../types/models';
import { upsertAdminFcmToken } from './firestoreService';

const DEVICE_ID_STORAGE_KEY = 'aqa_admin_push_device_id';
const LAST_SYNCED_TOKEN_KEY = 'aqa_admin_last_fcm_token';
const LAST_SYNCED_UID_KEY = 'aqa_admin_last_fcm_uid';

export type AdminPushStatus =
  | 'unsupported'
  | 'default'
  | 'denied'
  | 'granted'
  | 'local-only'
  | 'error';

export interface AdminPushRegistrationResult {
  ok: boolean;
  status: AdminPushStatus;
  token: string | null;
  message: string;
}

export interface ForegroundBookingAlertPayload {
  bookingId?: string;
  title: string;
  body: string;
  url?: string;
}

export function getChimeAudioUrl(): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.endsWith('/') ? base : `${base}/`}sounds/booking-chime.mp3`;
}

function playSynthFallbackChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const startBase = ctx.currentTime + 0.02;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = startBase + idx * 0.11;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.34);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 1200);
  } catch {
    // Audio playback blocked or unavailable in headless/restricted environment
  }
}

export async function playBookingChime(): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  try {
    const audio = new Audio(getChimeAudioUrl());
    audio.volume = 0.85;
    await audio.play();
    return true;
  } catch {
    playSynthFallbackChime();
    return false;
  }
}

export function isPushNotificationSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator
  );
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

async function getReadyServiceWorkerRegistration(
  timeoutMs = 2500
): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (!existing && !import.meta.env.PROD) {
      return null;
    }
    const readyPromise = navigator.serviceWorker.ready;
    const timeoutPromise = new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), timeoutMs);
    });
    return await Promise.race([readyPromise, timeoutPromise]);
  } catch {
    return null;
  }
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Admin Device';
  const ua = navigator.userAgent || '';

  const os = /android/i.test(ua)
    ? 'Android'
    : /iphone|ipad|ipod/i.test(ua)
    ? 'iOS'
    : /windows/i.test(ua)
    ? 'Windows'
    : /macintosh|mac os/i.test(ua)
    ? 'macOS'
    : /linux/i.test(ua)
    ? 'Linux'
    : 'Device';

  const browser = /edg/i.test(ua)
    ? 'Edge'
    : /chrome|crios/i.test(ua)
    ? 'Chrome'
    : /firefox|fxios/i.test(ua)
    ? 'Firefox'
    : /safari/i.test(ua)
    ? 'Safari'
    : 'Browser';

  return `${os} ${browser}`.slice(0, 160);
}

async function getOrCreateStableDeviceId(): Promise<string> {
  const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
  if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
    return existing;
  }

  const randomRaw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  const cleanId = `adm_${randomRaw.replace(/[^a-zA-Z0-9_-]/g, '')}`.slice(0, 64);

  try {
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, cleanId);
  } catch {
    // Ignore storage quota errors
  }
  return cleanId;
}

export async function getCurrentDeviceTokenId(): Promise<string> {
  return getOrCreateStableDeviceId();
}

export function formatTrialBookingSummary(booking: Partial<TrialBooking>): {
  title: string;
  body: string;
} {
  const name = booking.name?.trim() || 'New Student';
  const country = booking.country?.trim() || 'Online';
  const phone = booking.phone?.trim() || 'Phone provided';
  const time = booking.preferredTime?.trim() || 'Flexible time';
  const tz = booking.timezone?.trim() ? ` (${booking.timezone.trim()})` : '';

  return {
    title: '🎉 New Free Trial Booking!',
    body: `${name} • ${country} • ${phone} • ${time}${tz}`,
  };
}

export async function syncAdminFcmToken(params: {
  uid: string;
  adminName: string;
  email: string;
  requestPermission: boolean;
  forceSync?: boolean;
}): Promise<AdminPushRegistrationResult> {
  if (!isPushNotificationSupported()) {
    return {
      ok: false,
      status: 'unsupported',
      token: null,
      message: 'This browser does not support Web Push notifications. Foreground alerts remain active while Admin Panel is open.',
    };
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission === 'default' && params.requestPermission) {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = Notification.permission;
    }
  }

  if (permission === 'denied') {
    return {
      ok: false,
      status: 'denied',
      token: null,
      message:
        'Notifications are blocked in your browser settings. Please allow notifications for this site to get alerts on your phone.',
    };
  }

  if (permission === 'default') {
    return {
      ok: false,
      status: 'default',
      token: null,
      message: 'Tap "Allow Notifications" to receive instant alerts on your phone for every new booking.',
    };
  }

  try {
    const [{ app }, messagingMod] = await Promise.all([
      import('./firebase'),
      import('firebase/messaging'),
    ]);

    const supported = await messagingMod.isSupported().catch(() => false);
    if (!supported) {
      return {
        ok: true,
        status: 'local-only',
        token: null,
        message:
          'Foreground chime and alerts are enabled. On iPhone/iPad, install this Admin App to your Home Screen first for background push notifications.',
      };
    }

    const messaging = messagingMod.getMessaging(app);
    const swRegistration = await getReadyServiceWorkerRegistration();
    if (!swRegistration) {
      return {
        ok: true,
        status: 'local-only',
        token: null,
        message:
          'Foreground chime and booking alerts are active. Full background phone push notifications require the production PWA build.',
      };
    }
    const vapidKey = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim();

    let token = '';
    try {
      token = await messagingMod.getToken(
        messaging,
        vapidKey
          ? { vapidKey, serviceWorkerRegistration: swRegistration }
          : { serviceWorkerRegistration: swRegistration }
      );
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (
        errMsg.toLowerCase().includes('vapid') ||
        errMsg.toLowerCase().includes('applicationserverkey')
      ) {
        return {
          ok: true,
          status: 'local-only',
          token: null,
          message:
            'Foreground sound & alerts are active. Add VITE_FIREBASE_VAPID_KEY from Firebase Console > Cloud Messaging to receive phone push notifications when the app is closed.',
        };
      }
      throw err;
    }

    if (!token) {
      return {
        ok: false,
        status: 'error',
        token: null,
        message: 'Could not retrieve an FCM registration token on this device.',
      };
    }

    const tokenId = await getOrCreateStableDeviceId();
    const lastToken = window.localStorage.getItem(LAST_SYNCED_TOKEN_KEY);
    const lastUid = window.localStorage.getItem(LAST_SYNCED_UID_KEY);

    if (params.forceSync || lastToken !== token || lastUid !== params.uid) {
      await upsertAdminFcmToken({
        tokenId,
        uid: params.uid,
        adminName: params.adminName,
        email: params.email,
        token,
        deviceLabel: getDeviceLabel(),
      });
      try {
        window.localStorage.setItem(LAST_SYNCED_TOKEN_KEY, token);
        window.localStorage.setItem(LAST_SYNCED_UID_KEY, params.uid);
      } catch {
        // Ignore storage failure
      }
    }

    return {
      ok: true,
      status: 'granted',
      token,
      message: 'Phone push notifications are active for this admin device.',
    };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      token: null,
      message:
        err instanceof Error
          ? err.message
          : 'Failed to enable push notifications on this device.',
    };
  }
}

export async function subscribeForegroundAdminMessages(
  onAlert: (payload: ForegroundBookingAlertPayload) => void
): Promise<() => void> {
  if (!isPushNotificationSupported()) {
    return () => undefined;
  }

  try {
    const [{ app }, messagingMod] = await Promise.all([
      import('./firebase'),
      import('firebase/messaging'),
    ]);

    const supported = await messagingMod.isSupported().catch(() => false);
    if (!supported) {
      return () => undefined;
    }

    const messaging = messagingMod.getMessaging(app);
    return messagingMod.onMessage(messaging, (payload) => {
      const title =
        payload.notification?.title ||
        payload.data?.title ||
        '🎉 New Free Trial Booking!';
      const body =
        payload.notification?.body ||
        payload.data?.body ||
        'A new student has requested a 3-day free trial class.';
      onAlert({
        bookingId: payload.data?.bookingId,
        title,
        body,
        url: payload.data?.url,
      });
    });
  } catch {
    return () => undefined;
  }
}

export async function showBackgroundSystemNotificationFallback(params: {
  title: string;
  body: string;
  bookingId?: string;
}): Promise<void> {
  if (typeof window === 'undefined' || getNotificationPermissionState() !== 'granted') {
    return;
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await getReadyServiceWorkerRegistration();
      if (!reg) return;
      const adminBookingsUrl = new URL('./admin?tab=bookings', reg.scope).href;
      await reg.showNotification(params.title, {
        body: params.body,
        icon: new URL('./pwa-192x192.png', reg.scope).href,
        badge: new URL('./pwa-192x192.png', reg.scope).href,
        tag: params.bookingId ? `booking_${params.bookingId}` : 'ayesha_booking_alert',
        silent: false,
        data: {
          bookingId: params.bookingId || '',
          url: params.bookingId
            ? `${adminBookingsUrl}&booking=${encodeURIComponent(params.bookingId)}`
            : adminBookingsUrl,
        },
      });
    }
  } catch {
    // Non-blocking fallback
  }
}
