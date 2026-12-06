import { lazy, Suspense } from 'react';
import { AboutSection } from './components/AboutSection';
import { ContactSection } from './components/ContactSection';
import { CoursesSection } from './components/CoursesSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FaqSection } from './components/FaqSection';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { HowItWorksSection } from './components/HowItWorksSection';
import { Navbar } from './components/Navbar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlatformsSection } from './components/PlatformsSection';
import { TimingSection } from './components/TimingSection';
import { TopBar } from './components/TopBar';
import { TrustStrip } from './components/TrustStrip';
import { AuthProvider } from './contexts/AuthContext';
import { RouterProvider, useRouter } from './lib/router';

const LibraryPage = lazy(() =>
  import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage }))
);
const QuranPage = lazy(() =>
  import('./pages/QuranPage').then((m) => ({ default: m.QuranPage }))
);
const BookmarksPage = lazy(() =>
  import('./pages/BookmarksPage').then((m) => ({ default: m.BookmarksPage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const AdminLoginPage = lazy(() =>
  import('./pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const AssistantChatWidget = lazy(() =>
  import('./components/AssistantChatWidget').then((m) => ({ default: m.AssistantChatWidget }))
);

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

function RouteFallback() {
  return (
    <section className="py-16 px-gutter-md text-center bg-dark-surface min-h-[60vh] flex items-center justify-center">
      <p className="text-body-md text-dark-outline">Loading page...</p>
    </section>
  );
}

function AppShell() {
  const { pathname } = useRouter();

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
    <div className="min-h-screen flex flex-col bg-dark-surface text-dark-on-surface font-body antialiased selection:bg-gold-on-dark selection:text-on-gold-dark overflow-x-clip">
      <TopBar />
      <Navbar />
      <main id="top" className="flex-1">
        <div key={pathname} className="page-enter">
          <Suspense fallback={<RouteFallback />}>{renderPage()}</Suspense>
        </div>
      </main>
      <Footer />
      <OfflineIndicator />
      <Suspense fallback={null}>
        <AssistantChatWidget />
      </Suspense>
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
