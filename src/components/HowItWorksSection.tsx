import { TRIAL_STEPS } from '../data/academyData';

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="py-12 lg:py-section bg-light-surface dark:bg-dark-surface"
    >
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-6 lg:gap-10">
        <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          How the free trial works
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6 items-stretch">
          {TRIAL_STEPS.map((item) => (
            <div
              key={item.step}
              className="card-interactive bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 lg:p-6 flex flex-col gap-2 lg:gap-3"
            >
              <span className="font-label text-label-sm text-gold-on-light dark:text-gold-on-dark">
                {item.step}
              </span>
              <h3 className="font-headline text-headline-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                {item.title}
              </h3>
              <p className="text-body-md text-light-on-surface-card dark:text-dark-on-surface-card">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
