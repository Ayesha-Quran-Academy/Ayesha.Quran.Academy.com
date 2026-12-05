import { usePWAInstall } from '../hooks/usePWAInstall';
import { AcademyLogo } from './AcademyMedia';

export function MobileInstallBanner() {
  const {
    showBanner,
    isAndroid,
    statusMessage,
    showIOSGuide,
    setShowIOSGuide,
    showAndroidFallbackGuide,
    setShowAndroidFallbackGuide,
    install,
    dismiss,
  } = usePWAInstall();

  if (!showBanner) {
    return null;
  }

  return (
    <>
      <aside
        aria-label="Install our App"
        className="md:hidden bg-brand-dark-green border-b border-gold-on-dark/25 text-dark-on-surface px-gutter-md py-2.5"
      >
        <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <AcademyLogo sizeClass="w-8 h-8" variant="footer" />
            <div className="min-w-0">
              <p className="font-label text-label-sm text-dark-on-surface font-semibold leading-tight truncate">
                Install our App
              </p>
              <p className="text-[12px] text-dark-outline leading-tight truncate">
                {statusMessage ||
                  (isAndroid
                    ? 'Quick offline access on Android'
                    : 'Add to Home Screen for quick access')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void install()}
              className="inline-flex items-center justify-center gap-1 min-h-[36px] px-3.5 py-1.5 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-sm hover:opacity-90 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                install_mobile
              </span>
              <span>Install</span>
            </button>

            <button
              type="button"
              onClick={dismiss}
              aria-label="Close install app banner"
              className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-DEFAULT text-dark-outline hover:text-dark-on-surface hover:bg-dark-surface-muted cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>
      </aside>

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="w-full max-w-sm rounded-lg bg-dark-surface-card border border-gold-on-dark/35 p-6 text-dark-on-surface shadow-xl flex flex-col gap-3">
            <h2 id="ios-install-title" className="font-headline text-headline-sm text-gold-on-dark">
              Install on iPhone or iPad
            </h2>
            <p className="text-body-sm text-dark-on-surface leading-relaxed">
              1. Tap the <strong>Share</strong> icon in your Safari toolbar.
              <br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-1 min-h-[42px] w-full rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {showAndroidFallbackGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="android-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="w-full max-w-sm rounded-lg bg-dark-surface-card border border-gold-on-dark/35 p-6 text-dark-on-surface shadow-xl flex flex-col gap-3">
            <h2
              id="android-install-title"
              className="font-headline text-headline-sm text-gold-on-dark"
            >
              Install on Android
            </h2>
            <p className="text-body-sm text-dark-on-surface leading-relaxed">
              Tap your browser menu (<strong>⋮</strong>) and choose{' '}
              <strong>Install app</strong> or <strong>Add to Home screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowAndroidFallbackGuide(false)}
              className="mt-1 min-h-[42px] w-full rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
