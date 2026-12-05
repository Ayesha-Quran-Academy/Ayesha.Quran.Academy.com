import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from '../lib/router';
import { AcademyLogo } from './AcademyMedia';

interface NavbarProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

export function Navbar({ isDark, onToggleTheme }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, profile, isAdmin, logout } = useAuth();
  const { pathname, hrefFor, navigate, navigateToSection } = useRouter();

  const displayName =
    profile?.name || user?.displayName || user?.email?.split('@')[0] || 'Student';

  const handleSectionClick = (hashId: string) => {
    setMobileMenuOpen(false);
    navigateToSection(hashId);
  };

  const handleRouteClick = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-light-surface-card/95 dark:bg-dark-surface-card/95 backdrop-blur-sm border-b border-light-outline-variant dark:border-dark-outline-variant shadow-sm">
      <div className="max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-lg h-16 lg:h-20 flex items-center justify-between gap-2 lg:gap-4">
        <a
          href={hrefFor('/')}
          onClick={(e) => {
            e.preventDefault();
            handleRouteClick('/');
          }}
          className="flex items-center gap-2.5 lg:gap-3 min-w-0 shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-DEFAULT"
        >
          <AcademyLogo sizeClass="w-10 h-10 lg:w-12 lg:h-12" variant="header" />
          <span className="font-headline text-headline-sm text-light-on-surface-card dark:text-dark-on-surface-card whitespace-nowrap">
            Ayesha Quran Academy
          </span>
        </a>

        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-4 xl:gap-5">
          <a
            href={hrefFor('/#about')}
            onClick={(e) => {
              e.preventDefault();
              handleSectionClick('about');
            }}
            className="font-label text-label-sm xl:text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card hover:text-light-primary dark:hover:text-gold-on-dark transition-colors duration-state-change py-2 whitespace-nowrap shrink-0"
          >
            About
          </a>
          <a
            href={hrefFor('/#courses')}
            onClick={(e) => {
              e.preventDefault();
              handleSectionClick('courses');
            }}
            className="font-label text-label-sm xl:text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card hover:text-light-primary dark:hover:text-gold-on-dark transition-colors duration-state-change py-2 whitespace-nowrap shrink-0"
          >
            Courses
          </a>
          <a
            href={hrefFor('/library')}
            onClick={(e) => {
              e.preventDefault();
              handleRouteClick('/library');
            }}
            className={`font-label text-label-sm xl:text-label-lg transition-colors duration-state-change py-2 whitespace-nowrap shrink-0 ${
              pathname === '/library'
                ? 'text-light-primary dark:text-gold-on-dark underline underline-offset-4'
                : 'text-light-on-surface-card dark:text-dark-on-surface-card hover:text-light-primary dark:hover:text-gold-on-dark'
            }`}
          >
            Read Online
          </a>
          <a
            href={hrefFor('/quran')}
            onClick={(e) => {
              e.preventDefault();
              handleRouteClick('/quran');
            }}
            className={`font-label text-label-sm xl:text-label-lg transition-colors duration-state-change py-2 whitespace-nowrap shrink-0 ${
              pathname === '/quran'
                ? 'text-light-primary dark:text-gold-on-dark underline underline-offset-4'
                : 'text-light-on-surface-card dark:text-dark-on-surface-card hover:text-light-primary dark:hover:text-gold-on-dark'
            }`}
          >
            Quran
          </a>
          <a
            href={hrefFor('/#contact')}
            onClick={(e) => {
              e.preventDefault();
              handleSectionClick('contact');
            }}
            className="font-label text-label-sm xl:text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card hover:text-light-primary dark:hover:text-gold-on-dark transition-colors duration-state-change py-2 whitespace-nowrap shrink-0"
          >
            Contact
          </a>
        </nav>

        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <button
            id="theme-toggle-desktop"
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={isDark}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
            <span className="font-label text-label-sm hidden xl:inline">
              {isDark ? 'Light mode' : 'Dark mode'}
            </span>
          </button>

          {user ? (
            <>
              <button
                type="button"
                onClick={() => handleRouteClick('/bookmarks')}
                className={`inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-DEFAULT border font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
                  pathname === '/bookmarks'
                    ? 'border-light-primary dark:border-gold-on-dark bg-light-surface-muted dark:bg-dark-surface-muted text-light-primary dark:text-gold-on-dark'
                    : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  bookmarks
                </span>
                <span className="max-w-[120px] truncate">{displayName}</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleRouteClick('/admin')}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-DEFAULT bg-brand-dark-green text-gold-on-dark border border-gold-on-dark/40 font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    admin_panel_settings
                  </span>
                  <span>Admin</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center justify-center min-h-[42px] px-3.5 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleRouteClick('/login')}
                className="inline-flex items-center justify-center min-h-[42px] px-4 rounded-DEFAULT border border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In / Sign Up
              </button>

              <a
                href={hrefFor('/#contact')}
                onClick={(e) => {
                  e.preventDefault();
                  handleSectionClick('contact');
                }}
                className="inline-flex items-center justify-center min-h-[42px] px-5 py-2 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark transition-opacity duration-state-change whitespace-nowrap shrink-0"
              >
                Free trial
              </a>
            </>
          )}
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
            <a
              href={hrefFor('/#about')}
              onClick={(e) => {
                e.preventDefault();
                handleSectionClick('about');
              }}
              className="min-h-[44px] flex items-center font-label text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card"
            >
              About
            </a>
            <a
              href={hrefFor('/#courses')}
              onClick={(e) => {
                e.preventDefault();
                handleSectionClick('courses');
              }}
              className="min-h-[44px] flex items-center font-label text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card"
            >
              Courses
            </a>
            <a
              href={hrefFor('/library')}
              onClick={(e) => {
                e.preventDefault();
                handleRouteClick('/library');
              }}
              className="min-h-[44px] flex items-center font-label text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card"
            >
              Read Online
            </a>
            <a
              href={hrefFor('/quran')}
              onClick={(e) => {
                e.preventDefault();
                handleRouteClick('/quran');
              }}
              className="min-h-[44px] flex items-center font-label text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card"
            >
              Quran (Colour Tajweed)
            </a>
            <a
              href={hrefFor('/#how-it-works')}
              onClick={(e) => {
                e.preventDefault();
                handleSectionClick('how-it-works');
              }}
              className="min-h-[44px] flex items-center font-label text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card"
            >
              How it works
            </a>
            <a
              href={hrefFor('/#faq')}
              onClick={(e) => {
                e.preventDefault();
                handleSectionClick('faq');
              }}
              className="min-h-[44px] flex items-center font-label text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card"
            >
              FAQ
            </a>
            <a
              href={hrefFor('/#contact')}
              onClick={(e) => {
                e.preventDefault();
                handleSectionClick('contact');
              }}
              className="min-h-[44px] flex items-center font-label text-label-lg text-light-on-surface-card dark:text-dark-on-surface-card"
            >
              Contact
            </a>

            {user ? (
              <div className="mt-2 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
                <div className="text-body-sm text-light-outline dark:text-dark-outline">
                  Signed in as <strong className="text-light-on-surface dark:text-dark-on-surface">{displayName}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => handleRouteClick('/bookmarks')}
                  className="min-h-[44px] flex items-center justify-center rounded-DEFAULT border border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-label text-label-lg"
                >
                  My Bookmarks
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleRouteClick('/admin')}
                    className="min-h-[44px] flex items-center justify-center rounded-DEFAULT bg-brand-dark-green text-gold-on-dark font-label text-label-lg"
                  >
                    Admin Panel
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="min-h-[44px] flex items-center justify-center rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="mt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => handleRouteClick('/login')}
                  className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-DEFAULT border border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-label text-label-lg"
                >
                  Sign In / Sign Up
                </button>
                <a
                  href={hrefFor('/#contact')}
                  onClick={(e) => {
                    e.preventDefault();
                    handleSectionClick('contact');
                  }}
                  className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg"
                >
                  Free trial
                </a>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
