import {
  EMAIL_ADDRESS,
  PHONE_DISPLAY_INTL,
  PHONE_DISPLAY_LOCAL,
} from '../data/academyData';

export function TopBar() {
  return (
    <div className="bg-brand-dark-green text-light-on-primary border-b border-light-on-primary/10">
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg py-2.5 flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-1.5 lg:gap-3">
        <div className="flex items-start lg:items-center gap-2">
          <span
            className="material-symbols-outlined text-[16px] lg:text-[18px] text-gold-on-dark mt-0.5 lg:mt-0 shrink-0"
            aria-hidden="true"
          >
            call
          </span>
          <span className="text-body-sm text-light-on-primary">
            Office, call and WhatsApp:{' '}
            <a
              href="tel:+923334674334"
              className="font-semibold underline decoration-gold-on-dark/60 hover:text-gold-on-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark transition-colors duration-state-change"
            >
              {PHONE_DISPLAY_LOCAL}
            </a>{' '}
            (international:{' '}
            <a
              href="tel:+923334674334"
              className="font-semibold underline decoration-gold-on-dark/60 hover:text-gold-on-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark transition-colors duration-state-change"
            >
              {PHONE_DISPLAY_INTL}
            </a>
            )
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="material-symbols-outlined text-[16px] lg:text-[18px] text-gold-on-dark shrink-0"
            aria-hidden="true"
          >
            mail
          </span>
          <a
            href={`mailto:${EMAIL_ADDRESS}`}
            className="text-body-sm text-light-on-primary hover:text-gold-on-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark transition-colors duration-state-change"
          >
            {EMAIL_ADDRESS}
          </a>
        </div>
      </div>
    </div>
  );
}
