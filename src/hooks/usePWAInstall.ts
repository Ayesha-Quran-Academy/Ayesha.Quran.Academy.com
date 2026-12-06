import { useCallback, useEffect, useState } from 'react';
import { useOptionalBasePath } from '../lib/router';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const DISMISS_STORAGE_KEY = 'aqa_install_banner_dismissed';
export const INSTALLED_STORAGE_KEY = 'aqa_app_installed';
export const APK_RELATIVE_PATH = '/downloads/ayesha-quran-academy.apk';

export function isAndroidUserAgent(ua: string): boolean {
  return /android/i.test(ua);
}

export function isIOSUserAgent(ua: string): boolean {
  return /iphone|ipad|ipod/i.test(ua);
}

export function isMobileUserAgent(ua: string): boolean {
  return /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile/i.test(ua);
}

export function shouldShowInstallBanner(params: {
  isMobile: boolean;
  isInstalled: boolean;
  isDismissed: boolean;
}): boolean {
  return params.isMobile && !params.isInstalled && !params.isDismissed;
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

function readStorageFlag(key: string): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeStorageFlag(key: string): void {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function usePWAInstall() {
  const basePath = useOptionalBasePath();
  const apkUrl = `${basePath}${APK_RELATIVE_PATH}`;

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => readStorageFlag(INSTALLED_STORAGE_KEY));
  const [isDismissed, setIsDismissed] = useState<boolean>(() => readStorageFlag(DISMISS_STORAGE_KEY));
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const narrow =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(max-width: 767px)').matches
        : false;
    const ua = typeof window.navigator !== 'undefined' ? window.navigator.userAgent || '' : '';
    return narrow || isMobileUserAgent(ua);
  });
  const [isAndroid, setIsAndroid] = useState<boolean>(false);
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [apkAvailable, setApkAvailable] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState<boolean>(false);
  const [showAndroidFallbackGuide, setShowAndroidFallbackGuide] = useState<boolean>(false);

  useEffect(() => {
    const ua = typeof window.navigator !== 'undefined' ? window.navigator.userAgent || '' : '';
    const androidDevice = isAndroidUserAgent(ua);
    const iosDevice = isIOSUserAgent(ua);
    setIsAndroid(androidDevice);
    setIsIOS(iosDevice);

    const hasMatchMedia = typeof window.matchMedia === 'function';
    const checkMobile = () => {
      const mobileScreen = hasMatchMedia
        ? window.matchMedia('(max-width: 767px)').matches
        : false;
      setIsMobile(mobileScreen);
    };
    checkMobile();

    const mq = hasMatchMedia ? window.matchMedia('(max-width: 767px)') : null;
    mq?.addEventListener?.('change', checkMobile);

    const standalone =
      (hasMatchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      (window.navigator as Navigator & { standalone?: boolean })?.standalone === true ||
      Boolean((window as Window & { Capacitor?: unknown }).Capacitor) ||
      readStorageFlag(INSTALLED_STORAGE_KEY);

    if (standalone) {
      setIsInstalled(true);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      writeStorageFlag(INSTALLED_STORAGE_KEY);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    let cancelled = false;
    const controller = new AbortController();
    const probeTimer = window.setTimeout(() => {
      if (cancelled) return;
      fetch(apkUrl, { method: 'HEAD', cache: 'no-store', signal: controller.signal })
        .then((res) => {
          if (cancelled) return;
          const contentType = (res.headers.get('content-type') || '').toLowerCase();
          if (
            res.status === 200 &&
            res.headers.get('x-apk-available') !== 'false' &&
            !contentType.includes('text/html')
          ) {
            setApkAvailable(true);
          }
        })
        .catch(() => {
          // Non-blocking: fall back to PWA prompt or install instructions
        });
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(probeTimer);
      controller.abort();
      mq?.removeEventListener?.('change', checkMobile);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [apkUrl]);

  const dismiss = useCallback(() => {
    setIsDismissed(true);
    writeStorageFlag(DISMISS_STORAGE_KEY);
  }, []);

  const triggerApkDownload = useCallback(() => {
    const link = document.createElement('a');
    link.href = apkUrl;
    link.download = 'ayesha-quran-academy.apk';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, [apkUrl]);

  const install = useCallback(async () => {
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }

    let triggeredSomething = false;

    if (apkAvailable) {
      triggerApkDownload();
      setStatusMessage(
        'APK download started. Open the downloaded file to install Ayesha Quran Academy on Android.'
      );
      triggeredSomething = true;
    }

    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        triggeredSomething = true;
        if (outcome === 'accepted') {
          setIsInstalled(true);
          setDeferredPrompt(null);
          writeStorageFlag(INSTALLED_STORAGE_KEY);
          setStatusMessage('Ayesha Quran Academy has been installed.');
        }
      } catch {
        // Ignore prompt dismissal errors
      }
    }

    if (!triggeredSomething) {
      setShowAndroidFallbackGuide(true);
    }
  }, [apkAvailable, deferredPrompt, isIOS, triggerApkDownload]);

  const installPwaOnly = useCallback(async () => {
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setIsInstalled(true);
          setDeferredPrompt(null);
          writeStorageFlag(INSTALLED_STORAGE_KEY);
          setStatusMessage('Admin app installed on your home screen.');
        }
        return;
      } catch {
        // Fall through to guide
      }
    }
    setShowAndroidFallbackGuide(true);
  }, [deferredPrompt, isIOS]);

  return {
    apkUrl,
    apkAvailable,
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isDismissed,
    isMobile,
    isAndroid,
    isIOS,
    showBanner: shouldShowInstallBanner({ isMobile, isInstalled, isDismissed }),
    statusMessage,
    showIOSGuide,
    setShowIOSGuide,
    showAndroidFallbackGuide,
    setShowAndroidFallbackGuide,
    install,
    installPwaOnly,
    dismiss,
  };
}
