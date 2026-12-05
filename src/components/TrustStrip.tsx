const TRUST_ITEMS = [
  { icon: 'person', label: 'One-to-one classes' },
  { icon: 'groups', label: 'Boys, girls and adults' },
  { icon: 'schedule', label: 'Flexible class times' },
  { icon: 'public', label: 'Students in UK, USA and Pakistan' },
];

export function TrustStrip() {
  return (
    <section
      aria-label="Key highlights"
      className="bg-light-surface-card dark:bg-dark-surface-card border-b border-light-outline-variant dark:border-dark-outline-variant"
    >
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg py-5 lg:py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        {TRUST_ITEMS.map((item) => (
          <div key={item.label} className="flex items-center gap-3 py-1 lg:py-2">
            <span
              className="material-symbols-outlined text-[22px] text-light-primary dark:text-gold-on-dark shrink-0"
              aria-hidden="true"
            >
              {item.icon}
            </span>
            <span className="font-label text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card">
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
