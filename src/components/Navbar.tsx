import { useState } from 'react';
import { AcademyLogo } from './AcademyMedia';

interface NavbarProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

const NAV_LINKS = [
  { href: '#about', label: 'About' },
  { href: '#courses', label: 'Courses' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#faq', label: 'FAQ' },
  { href: '#contact', label: 'Contact' },
];

export function Navbar({ isDark, onToggleTheme }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-light-surface-card/95 dark:bg-dark-surface-card/95 backdrop-blur-sm border-b border-light-outline-variant dark:border-dark-outline-variant shadow-sm">
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg h-16 lg:h-20 flex items-center justify-between gap-2 lg:gap-6">
        <a
          href="#top"
          className="flex items-center gap-2.5 lg:gap-3 min-w-0 shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-DEFAULT"
        >
          <AcademyLogo sizeClass="w-11 h-11 lg:w-12 lg:h-12" variant="header" />
          <span className="font-headline text-headline-sm text-light-on-surface-card dark:text-dark-on-surface-card whitespace-nowrap">
            Ayesha Quran Academy
          </span>
        </a>

        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="font-label text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card hover:text-light-primary dark:hover:text-gold-on-dark transition-colors duration-state-change py-2 whitespace-nowrap shrink-0"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <button
            id="theme-toggle-desktop"
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={isDark}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
            <span className="font-label text-label-sm">
              {isDark ? 'Light mode' : 'Dark mode'}
            </span>
          </button>

          <a
            href="#contact"
            className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark transition-opacity duration-state-change whitespace-nowrap shrink-0"
          >
            Free trial
          </a>
        </div>

        <div className="flex lg:hidden items-center gap-2 shrink-0">
          <button
            id="mobile-theme-toggle"
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={isDark}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
          <button
            id="mobile-menu-toggle"
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu-panel"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface dark:text-dark-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          id="mobile-menu-panel"
          className="lg:hidden border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-card dark:bg-dark-surface-card px-gutter-md py-4"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] flex items-center font-label text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card hover:text-light-primary dark:hover:text-gold-on-dark"
              >
                {link.label}
              </a>
            ))}
            <a
              href="#contact"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2 inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg"
            >
              Free trial
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
