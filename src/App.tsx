import { useEffect, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { ContactSection } from './components/ContactSection';
import { CoursesSection } from './components/CoursesSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FaqSection } from './components/FaqSection';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { HowItWorksSection } from './components/HowItWorksSection';
import { Navbar } from './components/Navbar';
import { PlatformsSection } from './components/PlatformsSection';
import { TimingSection } from './components/TimingSection';
import { TopBar } from './components/TopBar';
import { TrustStrip } from './components/TrustStrip';
import { AuthProvider } from './contexts/AuthContext';
import { RouterProvider, useRouter } from './lib/router';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminPage } from './pages/AdminPage';
import { BookmarksPage } from './pages/BookmarksPage';
import { LibraryPage } from './pages/LibraryPage';
import { LoginPage } from './pages/LoginPage';
import { QuranPage } from './pages/QuranPage';

function HomePage() {
  return (
    <>
      <Hero />
      <TrustStrip />
      <AboutSection />
      <CoursesSection />
      <HowItWorksSection />
      <PlatformsSection />
      <TimingSection />
      <FaqSection />
      <ContactSection />
    </>
  );
}

function AppShell() {
  const { pathname } = useRouter();
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('aya-theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const html = document.documentElement;
    if (isDark) {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    try {
      localStorage.setItem('aya-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [isDark]);

  const renderPage = () => {
    switch (pathname) {
      case '/library':
        return <LibraryPage />;
      case '/quran':
        return <QuranPage />;
      case '/bookmarks':
        return <BookmarksPage />;
      case '/login':
        return <LoginPage />;
      case '/admin-login':
        return <AdminLoginPage />;
      case '/admin':
        return <AdminPage />;
      case '/':
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased selection:bg-gold-on-dark selection:text-on-gold-dark">
      <TopBar />
      <Navbar isDark={isDark} onToggleTheme={() => setIsDark((prev) => !prev)} />
      <main id="top" className="flex-1">
        {renderPage()}
      </main>
      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <RouterProvider>
          <AppShell />
        </RouterProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
