import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchUserBookmarks,
  fetchUserProgress,
  removeBookmark,
} from '../lib/firestoreService';
import { useRouter } from '../lib/router';
import { ReadingProgress, UserBookmark } from '../types/models';

export function BookmarksPage() {
  const { user, authReady } = useAuth();
  const { navigate } = useRouter();

  const [bookmarks, setBookmarks] = useState<UserBookmark[]>([]);
  const [progressList, setProgressList] = useState<ReadingProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([fetchUserBookmarks(user.uid), fetchUserProgress(user.uid)])
      .then(([bm, prog]) => {
        if (!active) return;
        setBookmarks(bm);
        setProgressList(prog);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? 'Could not load your saved bookmarks and reading progress.'
            : 'Failed to load bookmarks.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authReady, user]);

  const handleDelete = async (bookmarkId: string) => {
    if (!user) return;
    setDeletingId(bookmarkId);
    try {
      await removeBookmark(user.uid, bookmarkId);
      setBookmarks((prev) => prev.filter((item) => item.id !== bookmarkId));
    } catch {
      setError('Could not remove that bookmark. Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  if (!authReady) {
    return (
      <section className="py-12 px-gutter-md lg:px-gutter-lg max-w-[1200px] mx-auto">
        <p className="text-body-md text-light-outline dark:text-dark-outline">Loading account...</p>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="py-14 bg-light-surface dark:bg-dark-surface min-h-[65vh]">
        <div className="max-w-[600px] mx-auto px-gutter-md lg:px-gutter-lg">
          <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-8 flex flex-col gap-4 text-center items-center">
            <span
              className="material-symbols-outlined text-[42px] text-light-primary dark:text-gold-on-dark"
              aria-hidden="true"
            >
              bookmarks
            </span>
            <h1 className="font-headline text-headline-md text-light-on-surface-card dark:text-dark-on-surface-card">
              My Bookmarks &amp; Progress
            </h1>
            <p className="text-body-md text-light-outline dark:text-dark-outline">
              Sign in to save Quran ayah bookmarks, book page markers, and automatically resume
              where you left off.
            </p>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="btn-interactive mt-2 inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-DEFAULT bg-light-primary border border-gold-on-dark/35 text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              Sign In or Sign Up
            </button>
          </div>
        </div>
      </section>
    );
  }

  const quranProgress = progressList.find((p) => p.id === 'quran');
  const lastBookProgress = progressList.find((p) => p.id === 'lastBook');

  return (
    <section className="py-10 lg:py-14 bg-light-surface dark:bg-dark-surface min-h-[70vh]">
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              My Bookmarks &amp; Continue Reading
            </h1>
            <p className="text-body-md text-light-outline dark:text-dark-outline">
              Your saved Quran ayahs, book pages, and latest reading progress.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/quran')}
              className="btn-interactive inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-DEFAULT border border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-label text-label-lg hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                menu_book
              </span>
              <span>Open Quran</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/library')}
              className="btn-interactive inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-DEFAULT bg-light-primary border border-gold-on-dark/35 text-light-on-primary font-label text-label-lg hover:bg-brand-dark-green cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                auto_stories
              </span>
              <span>Open Library</span>
            </button>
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

        {/* Continue Reading */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <article className="card-interactive bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-sm text-gold-on-light dark:text-gold-on-dark">
                Continue Reading · Quran
              </span>
              {quranProgress ? (
                <>
                  <h2 className="font-headline text-headline-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Surah {quranProgress.surahName || quranProgress.surahNumber}
                  </h2>
                  <p className="text-body-md text-light-outline dark:text-dark-outline">
                    Last saved at Surah {quranProgress.surahNumber}, Ayah {quranProgress.ayahNumber}
                    {quranProgress.juzNumber ? ` · Para (Juz) ${quranProgress.juzNumber}` : ''}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="font-headline text-headline-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Start reading the Quran
                  </h2>
                  <p className="text-body-md text-light-outline dark:text-dark-outline">
                    Open any Surah or Para and your reading position will be saved automatically.
                  </p>
                </>
              )}
            </div>
            <div>
              <button
                type="button"
                onClick={() =>
                  navigate(
                    quranProgress?.surahNumber
                      ? `/quran?surah=${quranProgress.surahNumber}&ayah=${quranProgress.ayahNumber || 1}`
                      : '/quran'
                  )
                }
                className="btn-interactive inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-lg hover:opacity-90 cursor-pointer"
              >
                <span>{quranProgress ? 'Resume Quran' : 'Read Quran'}</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </article>

          <article className="card-interactive bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-sm text-gold-on-light dark:text-gold-on-dark">
                Continue Reading · Library Book
              </span>
              {lastBookProgress && lastBookProgress.bookId ? (
                <>
                  <h2 className="font-headline text-headline-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    {lastBookProgress.bookTitle}
                  </h2>
                  <p className="text-body-md text-light-outline dark:text-dark-outline tabular-nums">
                    Page {lastBookProgress.currentPage || 1}
                    {lastBookProgress.totalPages ? ` of ${lastBookProgress.totalPages}` : ''}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="font-headline text-headline-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Open a book from the Library
                  </h2>
                  <p className="text-body-md text-light-outline dark:text-dark-outline">
                    Your last viewed page in any PDF or study book is remembered here.
                  </p>
                </>
              )}
            </div>
            <div>
              <button
                type="button"
                onClick={() =>
                  navigate(
                    lastBookProgress?.bookId
                      ? `/library?book=${encodeURIComponent(lastBookProgress.bookId)}&page=${
                          lastBookProgress.currentPage || 1
                        }`
                      : '/library'
                  )
                }
                className="btn-interactive inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-DEFAULT border border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-label text-label-lg hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted cursor-pointer"
              >
                <span>{lastBookProgress?.bookId ? 'Resume Book' : 'Browse Library'}</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </article>
        </div>

        {/* Saved Bookmarks */}
        <div className="flex flex-col gap-4">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Saved Bookmarks ({bookmarks.length})
          </h2>

          {loading ? (
            <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-6">
              <p className="text-body-md text-light-outline dark:text-dark-outline">
                Loading your bookmarks...
              </p>
            </div>
          ) : bookmarks.length === 0 ? (
            <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-8 text-center flex flex-col items-center gap-3">
              <span
                className="material-symbols-outlined text-[36px] text-light-outline dark:text-dark-outline"
                aria-hidden="true"
              >
                bookmark_border
              </span>
              <p className="text-body-md text-light-outline dark:text-dark-outline">
                You have not bookmarked any Quran ayahs or book pages yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bookmarks.map((bm) => (
                <article
                  key={bm.id}
                  className="card-interactive bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 text-body-sm text-gold-on-light dark:text-gold-on-dark font-label">
                      <span>{bm.type === 'ayah' ? 'Quran Ayah' : 'Library Book Page'}</span>
                    </div>
                    <h3 className="font-headline text-headline-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                      {bm.title}
                    </h3>
                    {bm.subtitle && (
                      <p
                        dir="auto"
                        className="text-body-md text-light-on-surface-card/85 dark:text-dark-on-surface-card/85 line-clamp-3"
                      >
                        {bm.subtitle}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
                    <button
                      type="button"
                      onClick={() => {
                        if (bm.type === 'ayah' && bm.surahNumber) {
                          navigate(
                            `/quran?surah=${bm.surahNumber}&ayah=${bm.ayahNumber || 1}`
                          );
                        } else if (bm.type === 'book' && bm.bookId) {
                          navigate(
                            `/library?book=${encodeURIComponent(bm.bookId)}&page=${
                              bm.bookPage || 1
                            }`
                          );
                        }
                      }}
                      className="btn-interactive inline-flex items-center gap-1.5 min-h-[40px] px-4 py-1.5 rounded-DEFAULT bg-light-surface-muted dark:bg-dark-surface-muted text-light-primary dark:text-dark-primary font-label text-label-sm hover:opacity-90 cursor-pointer"
                    >
                      <span>Open</span>
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        open_in_new
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === bm.id}
                      onClick={() => void handleDelete(bm.id)}
                      aria-label={`Delete bookmark ${bm.title}`}
                      className="btn-interactive inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-DEFAULT text-light-error dark:text-dark-error hover:bg-light-error/10 dark:hover:bg-dark-error/15 font-label text-label-sm disabled:opacity-50 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        delete
                      </span>
                      <span>{deletingId === bm.id ? 'Removing...' : 'Delete'}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
