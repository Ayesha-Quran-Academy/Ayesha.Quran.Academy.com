import {
  EMAIL_ADDRESS,
  PHONE_DISPLAY_INTL,
  PHONE_DISPLAY_LOCAL,
  YOUTUBE_URL,
} from '../data/academyData';
import { AcademyLogo, KaabaBackdrop } from './AcademyMedia';

export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-brand-dark-green text-light-on-primary border-t border-gold-on-dark/20">
      <KaabaBackdrop mode="footer" />
      <div className="absolute inset-0 bg-brand-dark-green/85 pointer-events-none" aria-hidden="true" />
      <div className="relative max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg py-10 pb-24 lg:py-12 flex flex-col gap-6 lg:gap-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-start">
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
            <span className="font-label text-label-sm text-gold-on-dark">Contact</span>
            <a
              href="tel:+923334674334"
              className="text-body-md text-light-on-primary hover:text-gold-on-dark transition-colors duration-state-change"
            >
              {PHONE_DISPLAY_LOCAL} ({PHONE_DISPLAY_INTL})
            </a>
            <a
              href={`mailto:${EMAIL_ADDRESS}`}
              className="text-body-md text-light-on-primary hover:text-gold-on-dark transition-colors duration-state-change"
            >
              {EMAIL_ADDRESS}
            </a>
          </div>

          <div className="flex flex-col gap-3">
            <span className="font-label text-label-sm text-gold-on-dark">Follow us</span>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={YOUTUBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-DEFAULT bg-brand-green/60 border border-light-on-primary/15 text-light-on-primary hover:border-gold-on-dark hover:text-gold-on-dark transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  smart_display
                </span>
                <span className="font-label text-label-lg">YouTube</span>
              </a>
            </div>
          </div>
        </div>

        <div className="pt-4 lg:pt-6 border-t border-light-on-primary/15">
          <p className="text-body-sm text-light-on-primary/75">
            Ayesha Quran Academy. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
