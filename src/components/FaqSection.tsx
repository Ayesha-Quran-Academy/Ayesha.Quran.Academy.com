import { FAQ_ITEMS } from '../data/academyData';

export function FaqSection() {
  return (
    <section
      id="faq"
      className="py-12 lg:py-section bg-light-surface-card dark:bg-dark-surface-card border-y border-light-outline-variant dark:border-dark-outline-variant"
    >
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-6 lg:gap-8">
        <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface-card dark:text-dark-on-surface-card">
          Frequently asked questions
        </h2>

        <div className="flex flex-col gap-3 max-w-3xl">
          {FAQ_ITEMS.map((item) => (
            <details
              key={item.id}
              className="card-interactive group bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-hidden"
            >
              <summary className="flex items-center justify-between gap-3 lg:gap-4 min-h-[52px] px-4 py-3 lg:px-6 lg:py-4 cursor-pointer list-none font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-light-primary transition-colors duration-state-change">
                <span>{item.question}</span>
                <span
                  className="material-symbols-outlined text-[22px] text-light-primary dark:text-dark-primary transition-transform duration-state-change group-open:rotate-180 shrink-0"
                  aria-hidden="true"
                >
                  expand_more
                </span>
              </summary>
              <div className="px-4 pb-4 pt-1 lg:px-6 lg:pb-5 border-t border-light-outline-variant dark:border-dark-outline-variant">
                <p className="text-body-md text-light-on-surface dark:text-dark-on-surface pt-2 lg:pt-3">
                  {item.answer}
                </p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
