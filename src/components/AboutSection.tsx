import { WHATSAPP_URL } from '../data/academyData';

const CREDENTIALS = [
  { icon: 'location_on', label: 'Born in Punjab, raised in Lahore' },
  { icon: 'school', label: 'Graduate of Punjab University, Lahore' },
  { icon: 'workspace_premium', label: 'Alima course scholarship' },
];

export function AboutSection() {
  return (
    <section id="about" className="py-12 lg:py-section bg-light-surface dark:bg-dark-surface">
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
        <div className="lg:col-span-4 flex justify-center">
          <div className="w-48 h-48 lg:w-64 lg:h-64 rounded-full bg-light-surface-muted dark:bg-dark-surface-muted border-2 border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center justify-center gap-2 text-center p-4 lg:p-6">
            <span
              className="material-symbols-outlined text-[40px] lg:text-[48px] text-light-primary dark:text-dark-primary"
              aria-hidden="true"
            >
              account_circle
            </span>
            <span className="font-label text-label-lg text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Teacher photo
            </span>
          </div>
        </div>

        <div className="lg:col-span-8 flex flex-col gap-5">
          <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Meet your teacher
          </h2>

          <div className="flex flex-col gap-4 max-w-prose text-pretty">
            <p className="text-body-md lg:text-body-lg text-light-on-surface dark:text-dark-on-surface">
              I was born in Punjab and brought up in Lahore. I completed my graduation from Punjab
              University, Lahore, and I have received a scholarship for the Alima course.
            </p>
            <p className="text-body-md lg:text-body-lg text-light-on-surface dark:text-dark-on-surface">
              I love the Quran. I love Allah and our Prophet Muhammad ﷺ. I believe this love will
              lead me to Jannah, because it is a great motivation to perform my duty as a Muslim.
            </p>
            <p className="text-body-md lg:text-body-lg text-light-on-surface dark:text-dark-on-surface">
              That love is the reason I started Ayesha Quran Academy. Every student gets individual
              attention, a lesson plan that matches their level, and a teacher who tracks their
              progress. Whether your child is learning the Arabic letters for the first time or an
              adult wants to correct their recitation, we start from where you are.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 lg:gap-3 pt-1 lg:pt-2">
            {CREDENTIALS.map((cred) => (
              <span
                key={cred.label}
                className="inline-flex items-center gap-2 px-3.5 lg:px-4 py-2 rounded-DEFAULT bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant text-body-sm text-light-on-surface-card dark:text-dark-on-surface-card"
              >
                <span
                  className="material-symbols-outlined text-[18px] text-gold-on-light dark:text-gold-on-dark shrink-0"
                  aria-hidden="true"
                >
                  {cred.icon}
                </span>
                <span>{cred.label}</span>
              </span>
            ))}
          </div>

          <div className="pt-1 lg:pt-2">
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[48px] lg:min-h-[44px] w-full sm:w-auto px-6 py-3 rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-brand-dark-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                chat
              </span>
              <span>Chat with us on WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
