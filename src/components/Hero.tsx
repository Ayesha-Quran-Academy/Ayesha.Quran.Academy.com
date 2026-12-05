import { WHATSAPP_URL } from '../data/academyData';
import { useRouter } from '../lib/router';
import { KaabaBackdrop } from './AcademyMedia';

export function Hero() {
  const { hrefFor, navigateToSection } = useRouter();

  return (
    <section className="relative overflow-hidden bg-brand-dark-green text-light-on-primary">
      <KaabaBackdrop mode="hero" />
      <div className="absolute inset-0 bg-brand-dark-green/75 pointer-events-none" aria-hidden="true" />
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.05] pointer-events-none"
        aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="islamic-geo-hero" width="64" height="64" patternUnits="userSpaceOnUse">
            <path
              d="M32 4 L40 24 L60 32 L40 40 L32 60 L24 40 L4 32 L24 24 Z"
              fill="none"
              stroke="#E8C77A"
              strokeWidth="1"
            />
            <circle cx="32" cy="32" r="12" fill="none" stroke="#E8C77A" strokeWidth="0.75" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#islamic-geo-hero)" />
      </svg>

      <div className="relative max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg py-10 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center hero-fade-in">
        <div className="lg:col-span-7 flex flex-col gap-6">
          <p dir="rtl" lang="ar" className="font-arabic text-arabic-bismillah text-gold-on-dark">
            بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
          </p>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-primary text-balance">
            Learn the Quran online with a teacher who is only for you.
          </h1>
          <p className="text-body-md lg:text-body-lg text-light-on-primary/90 max-w-prose text-pretty">
            One-to-one live classes for children and adults in the UK, USA, Pakistan and across the
            world. Learn to read correctly, understand and memorise, step by step, from your own
            home.
          </p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4 pt-2">
            <a
              href={hrefFor('/#contact')}
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('contact');
              }}
              className="inline-flex items-center justify-center min-h-[48px] lg:min-h-[44px] w-full sm:w-auto px-6 py-3 lg:py-2.5 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark transition-opacity duration-state-change whitespace-nowrap"
            >
              Book your free 3-day trial
            </a>

            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[48px] lg:min-h-[44px] w-full sm:w-auto px-6 py-3 lg:py-2.5 rounded-DEFAULT border border-gold-on-dark text-gold-on-dark font-label text-label-lg hover:bg-brand-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                chat
              </span>
              <span>Chat on WhatsApp</span>
            </a>
          </div>
        </div>

        <aside className="lg:col-span-5 bg-brand-dark-green/80 backdrop-blur-md border border-gold-on-dark/30 rounded-lg p-5 lg:p-8 flex flex-col gap-4 lg:gap-5">
          <div className="flex items-center gap-2.5 lg:gap-3">
            <span
              className="material-symbols-outlined text-[24px] lg:text-[26px] text-gold-on-dark"
              aria-hidden="true"
            >
              verified
            </span>
            <h2 className="font-headline text-headline-sm lg:text-headline-md text-gold-on-dark">
              3 days free trial
            </h2>
          </div>
          <ul className="flex flex-col gap-3 lg:gap-4">
            <li className="flex items-start gap-2.5 lg:gap-3">
              <span
                className="material-symbols-outlined text-[20px] lg:text-[22px] text-gold-on-dark shrink-0 mt-0.5"
                aria-hidden="true"
              >
                check_circle
              </span>
              <span className="text-body-md lg:text-body-lg text-light-on-primary">
                30-minute live class each day
              </span>
            </li>
            <li className="flex items-start gap-2.5 lg:gap-3">
              <span
                className="material-symbols-outlined text-[20px] lg:text-[22px] text-gold-on-dark shrink-0 mt-0.5"
                aria-hidden="true"
              >
                check_circle
              </span>
              <span className="text-body-md lg:text-body-lg text-light-on-primary">
                Zoom, WhatsApp, Google Meet, Teams or FaceTime
              </span>
            </li>
            <li className="flex items-start gap-2.5 lg:gap-3">
              <span
                className="material-symbols-outlined text-[20px] lg:text-[22px] text-gold-on-dark shrink-0 mt-0.5"
                aria-hidden="true"
              >
                check_circle
              </span>
              <span className="text-body-md lg:text-body-lg text-light-on-primary">
                No payment, no commitment
              </span>
            </li>
          </ul>
        </aside>
      </div>
    </section>
  );
}
