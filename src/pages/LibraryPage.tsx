import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

const BookViewer = lazy(() =>
  import('../components/BookViewer').then((m) => ({ default: m.BookViewer }))
);
import { fetchBooks, fetchUserProgress } from '../lib/firestoreService';
import { filterBooks } from '../lib/libraryUtils';
import { useRouter } from '../lib/router';
import { BOOK_CATEGORIES, LibraryBook, ReadingProgress } from '../types/models';

export function LibraryPage() {
  const { user, authReady } = useAuth();
  const { search, navigate } = useRouter();

  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('All');
  const [activeBook, setActiveBook] = useState<LibraryBook | null>(null);
  const [initialViewerPage, setInitialViewerPage] = useState<number>(1);
  const [classModeActive, setClassModeActive] = useState(false);
  const [lastBookProgress, setLastBookProgress] = useState<ReadingProgress | null>(null);
  const [resumeNotice, setResumeNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchBooks()
      .then((items) => {
        if (!active) return;
        setBooks(items);

        // Deep link ?book=...&page=...
        const params = new URLSearchParams(search);
        const targetId = params.get('book');
        const targetPage = parseInt(params.get('page') || '1', 10);
        if (targetId) {
          const found = items.find((b) => b.id === targetId);
          if (found) {
            setActiveBook(found);
            setInitialViewerPage(Number.isNaN(targetPage) ? 1 : Math.max(1, targetPage));
          }
        }
      })
      .catch(() => {
        if (active) setError('Could not load library books. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search]);

  useEffect(() => {
    if (!authReady || !user) {
      setLastBookProgress(null);
      return;
    }
    fetchUserProgress(user.uid)
      .then((list) => {
        const found = list.find((p) => p.id === 'lastBook');
        setLastBookProgress(found || null);
      })
      .catch(() => {
        // Non-blocking
      });
  }, [authReady, user]);

  const filteredBooks = useMemo(
    () => filterBooks(books, searchQuery, selectedCategory, selectedLanguage),
    [books, searchQuery, selectedCategory, selectedLanguage]
  );

  const openBook = (book: LibraryBook, page = 1) => {
    setActiveBook(book);
    setInitialViewerPage(page);
  };

  if (activeBook) {
    return (
      <section className={classModeActive ? '' : 'py-6 lg:py-10 bg-dark-surface min-h-[80vh]'}>
        <div className={classModeActive ? '' : 'max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg'}>
          <Suspense
            fallback={
              <div className="py-16 text-center bg-dark-surface-card border border-dark-outline-variant rounded-lg">
                <p className="text-body-md text-dark-outline">Opening reader...</p>
              </div>
            }
          >
            <BookViewer
              book={activeBook}
              initialPage={initialViewerPage}
              onClose={() => setActiveBook(null)}
              onClassModeChange={setClassModeActive}
            />
          </Suspense>
        </div>
      </section>
    );
  }

  return (
    <section className="py-10 lg:py-14 bg-light-surface dark:bg-dark-surface min-h-[75vh]">
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2 max-w-2xl">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Read Online · Islamic Library
            </h1>
            <p className="text-body-md lg:text-body-lg text-light-outline dark:text-dark-outline">
              Browse Quran PDFs, Noorani Qaida, Tajweed guides, Tafseer, Hadith, and children&apos;s
              books directly inside the academy reader with Class Mode for live lessons.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/quran')}
            className="btn-interactive inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg hover:opacity-90 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              menu_book
            </span>
            <span>Open Colour Tajweed Quran</span>
          </button>
        </div>

        {/* Continue Reading Banner */}
        {user && lastBookProgress?.bookId && (
          <div className="bg-brand-dark-green text-light-on-primary rounded-lg p-5 flex flex-wrap items-center justify-between gap-4 border border-gold-on-dark/30">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-gold-on-dark">
                Continue Reading
              </span>
              <p className="font-headline text-headline-sm">
                {lastBookProgress.bookTitle} · Page {lastBookProgress.currentPage || 1}
              </p>
              {resumeNotice && (
                <p role="status" className="text-body-sm text-dark-error">
                  {resumeNotice}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setResumeNotice(null);
                const match = books.find((b) => b.id === lastBookProgress.bookId);
                if (match) {
                  openBook(match, lastBookProgress.currentPage || 1);
                } else {
                  setResumeNotice('This book is no longer available in the catalog.');
                }
              }}
              className="btn-interactive inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg cursor-pointer"
            >
              <span>Resume Reading</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        )}

        {/* Search & Filters */}
        <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-4 lg:p-5 flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <label className="md:col-span-6 flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                Search books
              </span>
              <div className="relative">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by title, author, or topic..."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
                <span
                  className="material-symbols-outlined text-[20px] text-light-outline dark:text-dark-outline absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                >
                  search
                </span>
              </div>
            </label>

            <label className="md:col-span-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                Category
              </span>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="min-h-[44px] px-3 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="All">All categories</option>
                {BOOK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="md:col-span-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                Language
              </span>
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                className="min-h-[44px] px-3 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="All">All languages</option>
                <option value="Urdu">Urdu</option>
                <option value="Arabic">Arabic</option>
                <option value="English">English</option>
              </select>
            </label>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-DEFAULT bg-light-error/10 dark:bg-dark-error/15 border border-light-error/30 text-light-error dark:text-dark-error text-body-sm"
          >
            {error}
          </div>
        )}

        {/* Books Grid */}
        {loading ? (
          <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-8 text-center">
            <p className="text-body-md text-light-outline dark:text-dark-outline">
              Loading library books...
            </p>
          </div>
        ) : filteredBooks.length === 0 ? (
          <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-10 text-center flex flex-col items-center gap-3">
            <span
              className="material-symbols-outlined text-[40px] text-light-outline dark:text-dark-outline"
              aria-hidden="true"
            >
              library_books
            </span>
            <h2 className="font-headline text-headline-sm text-light-on-surface-card dark:text-dark-on-surface-card">
              {books.length === 0 ? 'Library is ready for books' : 'No matching books found'}
            </h2>
            <p className="text-body-md text-light-outline dark:text-dark-outline max-w-md">
              {books.length === 0
                ? 'An academy administrator can upload PDF books, Quran PDFs, and study sheets from the Admin Panel.'
                : 'Try clearing your search or selecting another category.'}
            </p>
            {books.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setSelectedLanguage('All');
                }}
                className="btn-interactive mt-1 min-h-[40px] px-4 py-2 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-sm cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {filteredBooks.map((book) => (
              <article
                key={book.id}
                className="card-interactive h-full bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-4">
                  <div className="h-44 rounded-sm overflow-hidden bg-light-surface-muted dark:bg-dark-surface-muted border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center">
                    {book.coverUrl ? (
                      <img
                        src={book.coverUrl}
                        alt={book.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-light-primary dark:text-gold-on-dark p-4 text-center">
                        <span className="material-symbols-outlined text-[40px]" aria-hidden="true">
                          {book.fileType === 'pdf' ? 'menu_book' : 'image'}
                        </span>
                        <span className="font-label text-label-sm">
                          {book.fileType === 'pdf' ? 'PDF Book' : 'Study Image'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="text-body-sm font-label text-gold-on-light dark:text-gold-on-dark">
                      {book.category} · {book.language}
                    </div>
                    <h2 className="font-headline text-headline-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                      {book.title}
                    </h2>
                    {book.author && (
                      <p className="text-body-sm text-light-outline dark:text-dark-outline">
                        By {book.author}
                      </p>
                    )}
                    {book.description && (
                      <p className="text-body-md text-light-on-surface-card/85 dark:text-dark-on-surface-card/85 line-clamp-3">
                        {book.description}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openBook(book, 1)}
                  className="btn-interactive inline-flex items-center justify-center gap-2 min-h-[44px] w-full px-4 py-2 rounded-DEFAULT bg-light-primary border border-gold-on-dark/35 text-light-on-primary font-label text-label-lg hover:bg-brand-dark-green cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    chrome_reader_mode
                  </span>
                  <span>Read Inside Website</span>
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
