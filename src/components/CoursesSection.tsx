import { COURSES } from '../data/academyData';

export function CoursesSection() {
  return (
    <section
      id="courses"
      className="py-12 lg:py-section bg-light-surface-card dark:bg-dark-surface-card border-y border-light-outline-variant dark:border-dark-outline-variant"
    >
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-6 lg:gap-10">
        <div className="max-w-2xl">
          <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface-card dark:text-dark-on-surface-card">
            Courses
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6 items-stretch">
          {COURSES.map((course) => (
            <article
              key={course.id}
              className="card-interactive h-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 lg:p-6 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-3 lg:gap-4">
                <header className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 lg:w-11 lg:h-11 rounded-DEFAULT bg-light-surface-muted dark:bg-dark-surface-muted flex items-center justify-center text-light-primary dark:text-dark-primary shrink-0">
                    <span className="material-symbols-outlined text-[22px] lg:text-[24px]" aria-hidden="true">
                      {course.icon}
                    </span>
                  </div>
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant text-gold-on-light dark:text-gold-on-dark font-label text-label-sm whitespace-nowrap">
                    {course.audience}
                  </span>
                </header>
                <div className="flex flex-col gap-2">
                  <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                    {course.title}
                  </h3>
                  <p className="text-body-md text-light-on-surface dark:text-dark-on-surface">
                    {course.description}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
