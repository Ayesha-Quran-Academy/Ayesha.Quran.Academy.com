import { TIMING_ROWS } from '../data/academyData';

export function TimingSection() {
  return (
    <section
      id="timing"
      className="py-12 lg:py-section bg-light-surface dark:bg-dark-surface"
    >
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-6 lg:gap-8">
        <div className="flex flex-col gap-2 max-w-2xl">
          <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Class timing
          </h2>
          <p className="text-body-md lg:text-body-lg text-light-outline dark:text-dark-outline">
            Each class lasts 30 minutes. You pick the days and time, and we match you with a teacher.
          </p>
        </div>

        <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-muted dark:bg-dark-surface-muted border-b border-light-outline-variant dark:border-dark-outline-variant">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3 lg:px-6 lg:py-4 font-label text-label-sm text-light-primary dark:text-dark-primary"
                >
                  Country
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 lg:px-6 lg:py-4 font-label text-label-sm text-light-primary dark:text-dark-primary"
                >
                  Class times
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {TIMING_ROWS.map((row) => (
                <tr key={row.country}>
                  <td className="px-4 py-3 lg:px-6 lg:py-4 font-label text-label-sm lg:text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card">
                    {row.country}
                  </td>
                  <td className="px-4 py-3 lg:px-6 lg:py-4 font-body text-body-sm lg:text-body-md text-light-on-surface-card dark:text-dark-on-surface-card">
                    {row.times}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
