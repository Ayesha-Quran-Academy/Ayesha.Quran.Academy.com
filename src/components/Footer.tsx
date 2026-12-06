import {
  EMAIL_ADDRESS,
  FACEBOOK_URL,
  INSTAGRAM_URL,
  PHONE_DISPLAY_INTL,
  WHATSAPP_URL,
  YOUTUBE_URL,
} from '../data/academyData';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useRouter } from '../lib/router';
import { AcademyLogo, KaabaBackdrop } from './AcademyMedia';

export function Footer() {
  const { hrefFor, navigate } = useRouter();
  const {
    apkAvailable,
    apkUrl,
    isInstalled,
    isInstallable,
    statusMessage,
    showIOSGuide,
    setShowIOSGuide,
    showAndroidFallbackGuide,
    setShowAndroidFallbackGuide,
    install,
  } = usePWAInstall();

  return (
    <>
      <footer className="relative overflow-hidden bg-brand-dark-green text-light-on-primary border-t border-gold-on-dark/20">
        <KaabaBackdrop mode="footer" />
        <div
          className="absolute inset-0 bg-brand-dark-green/85 pointer-events-none"
          aria-hidden="true"
        />
        <div className="relative max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg py-10 pb-24 lg:py-12 lg:pb-16 flex flex-col gap-6 lg:gap-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 lg:gap-8 items-start">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <AcademyLogo sizeClass="w-11 h-11" variant="footer" />
                <span className="font-headline text-headline-sm text-light-on-primary">
                  Ayesha Quran Academy
                </span>
              </div>
              <p className="text-body-md text-light-on-primary/85">
                Online Quran classes for children and adults worldwide.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-label text-label-sm text-gold-on-dark">Study Resources</span>
              <a
                href={hrefFor('/quran')}
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/quran');
                }}
                className="text-body-md text-light-on-primary hover:text-gold-on-dark transition-colors duration-state-change"
              >
                Quran with Colour Tajweed
              </a>
              <a
                href={hrefFor('/library')}
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/library');
                }}
                className="text-body-md text-light-on-primary hover:text-gold-on-dark transition-colors duration-state-change"
              >
                Read Online Library
              </a>
              <a
                href={hrefFor('/bookmarks')}
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/bookmarks');
                }}
                className="text-body-md text-light-on-primary hover:text-gold-on-dark transition-colors duration-state-change"
              >
                My Bookmarks
              </a>
              <a
                href={hrefFor('/admin-login')}
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/admin-login');
                }}
                className="text-body-sm text-light-on-primary/75 hover:text-gold-on-dark transition-colors duration-state-change"
              >
                Admin Sign In
              </a>
            </div>

            <div className="flex flex-col gap-3">
              <span className="font-label text-label-sm text-gold-on-dark">Contact</span>
              <a
                href="tel:+923334674334"
                className="inline-flex items-center gap-2 text-body-md text-light-on-primary hover:text-gold-on-dark transition-colors duration-state-change whitespace-nowrap"
              >
                <span
                  className="material-symbols-outlined text-[18px] text-gold-on-dark shrink-0"
                  aria-hidden="true"
                >
                  call
                </span>
                <span>{PHONE_DISPLAY_INTL}</span>
              </a>
              <a
                href={`mailto:${EMAIL_ADDRESS}`}
                className="inline-flex items-center gap-2 text-body-md text-light-on-primary hover:text-gold-on-dark transition-colors duration-state-change break-all"
              >
                <span
                  className="material-symbols-outlined text-[18px] text-gold-on-dark shrink-0"
                  aria-hidden="true"
                >
                  mail
                </span>
                <span>{EMAIL_ADDRESS}</span>
              </a>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-interactive inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 mt-1 rounded-DEFAULT bg-brand-green border border-gold-on-dark/50 text-light-on-primary font-label text-label-sm hover:bg-brand-green/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark self-start"
              >
                <span className="material-symbols-outlined text-[18px] text-gold-on-dark" aria-hidden="true">
                  chat
                </span>
                <span>Chat on WhatsApp</span>
              </a>
            </div>

            <div className="flex flex-col gap-3">
              <span className="font-label text-label-sm text-gold-on-dark">Follow us</span>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={YOUTUBE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="YouTube"
                  title="YouTube"
                  className="btn-interactive inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-DEFAULT bg-brand-green/60 border border-light-on-primary/15 text-light-on-primary hover:border-gold-on-dark hover:text-gold-on-dark"
                >
                  <svg className="w-5 h-5 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.3 31.3 0 0 0 24 12a31.3 31.3 0 0 0-.5-5.8ZM9.6 15.6V8.4L15.8 12l-6.2 3.6Z" />
                  </svg>
                  <span className="font-label text-label-sm">YouTube</span>
                </a>

                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  title="Instagram"
                  className="btn-interactive inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-DEFAULT bg-brand-green/60 border border-light-on-primary/15 text-light-on-primary hover:border-gold-on-dark hover:text-gold-on-dark"
                >
                  <svg className="w-5 h-5 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2Zm0 2A3.5 3.5 0 0 0 4 7.5v9A3.5 3.5 0 0 0 7.5 20h9a3.5 3.5 0 0 0 3.5-3.5v-9A3.5 3.5 0 0 0 16.5 4h-9Zm9.75 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
                  </svg>
                  <span className="font-label text-label-sm">Instagram</span>
                </a>

                <a
                  href={FACEBOOK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  title="Facebook"
                  className="btn-interactive inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-DEFAULT bg-brand-green/60 border border-light-on-primary/15 text-light-on-primary hover:border-gold-on-dark hover:text-gold-on-dark"
                >
                  <svg className="w-5 h-5 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.2-1.5 1.6-1.5h1.6V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H7.7v3h2.6v8h3.2Z" />
                  </svg>
                  <span className="font-label text-label-sm">Facebook</span>
                </a>
              </div>
            </div>
          </div>

          {/* Dedicated Footer App / APK Install Card */}
          <aside
            id="footer-apk-install"
            aria-label="Download Android APK or Install App"
            className="card-interactive rounded-lg bg-dark-surface-card/90 border border-gold-on-dark/30 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <AcademyLogo sizeClass="w-11 h-11" variant="footer" />
              <div className="min-w-0 flex flex-col gap-0.5">
                <h2 className="font-headline text-headline-sm text-gold-on-dark">
                  Install our App (Android APK)
                </h2>
                <p className="text-body-sm text-dark-outline">
                  {statusMessage ||
                    (isInstalled
                      ? 'App is installed on this device. You can also re-download the Android APK anytime.'
                      : apkAvailable
                      ? 'Download the official Android APK or install the app for offline Quran & Library access.'
                      : isInstallable
                      ? 'Install Ayesha Quran Academy directly on your phone or desktop for fast offline access.'
                      : 'Install on Android or iPhone for instant offline access to the Quran & Library.')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                id="footer-install-app-btn"
                type="button"
                onClick={() => void install()}
                className="btn-interactive inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {apkAvailable ? 'download' : 'install_mobile'}
                </span>
                <span>{apkAvailable ? 'Download APK / Install' : 'Install App'}</span>
              </button>
            </div>
          </aside>

          <div className="pt-4 lg:pt-6 border-t border-light-on-primary/15">
            <p className="text-body-sm text-light-on-primary/75">
              Ayesha Quran Academy. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4"
        >
          <div className="modal-pop-in w-full max-w-sm rounded-lg bg-dark-surface-card border border-gold-on-dark/35 p-6 text-dark-on-surface shadow-xl flex flex-col gap-3">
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
              className="btn-interactive mt-1 min-h-[42px] w-full rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg cursor-pointer"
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
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4"
        >
          <div className="modal-pop-in w-full max-w-md rounded-lg bg-dark-surface-card border border-gold-on-dark/35 p-6 text-dark-on-surface shadow-xl flex flex-col gap-3">
            <h2
              id="android-install-title"
              className="font-headline text-headline-sm text-gold-on-dark"
            >
              Install Ayesha Quran Academy
            </h2>
            <p className="text-body-sm text-dark-on-surface leading-relaxed">
              Tap your browser menu (<strong>⋮</strong>) and choose{' '}
              <strong>Install app</strong> or <strong>Add to Home screen</strong>.
            </p>
            <p className="text-body-sm text-dark-outline leading-relaxed">
              When deployed with the GitHub Actions workflow, the signed Android APK file is hosted
              directly at <code className="text-gold-on-dark">{apkUrl}</code>.
            </p>
            <button
              type="button"
              onClick={() => setShowAndroidFallbackGuide(false)}
              className="btn-interactive mt-1 min-h-[42px] w-full rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
