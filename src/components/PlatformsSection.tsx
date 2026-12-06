import { PLATFORMS } from '../data/academyData';

export function PlatformsSection() {
  return (
    <section
      id="platforms"
      className="py-12 lg:py-section bg-light-surface-card dark:bg-dark-surface-card border-y border-light-outline-variant dark:border-dark-outline-variant"
    >
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-6 lg:gap-10">
        <div className="flex flex-col gap-2 max-w-2xl">
          <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface-card dark:text-dark-on-surface-card">
            Choose your class platform
          </h2>
          <p className="text-body-md lg:text-body-lg text-light-outline dark:text-dark-outline">
            Classes are live video lessons. Use whichever app you already have.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6 items-stretch">
          {PLATFORMS.map((platform) => (
            <article
              key={platform.id}
              className="card-interactive h-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 lg:p-6 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-2 lg:gap-3">
                <header className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-DEFAULT bg-light-surface-muted dark:bg-dark-surface-muted flex items-center justify-center text-light-primary dark:text-dark-primary shrink-0">
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      {platform.icon}
                    </span>
                  </div>
                  <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                    {platform.name}
                  </h3>
                </header>
                <p className="text-body-md text-light-on-surface dark:text-dark-on-surface">
                  {platform.description}
                </p>
              </div>

              {platform.href && platform.ctaLabel && (
                <footer>
                  <a
                    href={platform.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-interactive inline-flex items-center justify-center min-h-[44px] w-full px-4 py-2 rounded-DEFAULT border border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-label text-label-lg hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change"
                  >
                    <span>{platform.ctaLabel}</span>
                  </a>
                </footer>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
