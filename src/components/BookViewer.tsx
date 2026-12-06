import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchUserBookmarks,
  removeBookmark,
  saveBookProgress,
  upsertBookmark,
} from '../lib/firestoreService';
import { LibraryBook } from '../types/models';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

type ViewerTheme = 'dark' | 'sepia';

interface BookViewerProps {
  book: LibraryBook;
  initialPage?: number;
  onClose: () => void;
  onClassModeChange?: (active: boolean) => void;
}

export function BookViewer({
  book,
  initialPage = 1,
  onClose,
  onClassModeChange,
}: BookViewerProps) {
  const { user } = useAuth();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const [numPages, setNumPages] = useState<number>(1);
  const [currentPage, setCurrentPage] = useState<number>(Math.max(1, initialPage));
  const [jumpInput, setJumpInput] = useState<string>(String(Math.max(1, initialPage)));
  const [zoom, setZoom] = useState<number>(1.2);
  const [viewerTheme, setViewerTheme] = useState<ViewerTheme>('dark');
  const [invertPdf, setInvertPdf] = useState<boolean>(true);
  const [largeTextMode, setLargeTextMode] = useState<boolean>(false);
  const [largeTextSize, setLargeTextSize] = useState<number>(22);
  const [extractedText, setExtractedText] = useState<string>('');
  const [classMode, setClassMode] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [loadingDoc, setLoadingDoc] = useState<boolean>(true);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [bookmarkMessage, setBookmarkMessage] = useState<string | null>(null);
  const [bookmarkedPages, setBookmarkedPages] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!user) {
      setBookmarkedPages(new Set());
      return;
    }
    fetchUserBookmarks(user.uid)
      .then((list) => {
        const pages = new Set<number>();
        for (const item of list) {
          if (item.type === 'book' && item.bookId === book.id && item.bookPage) {
            pages.add(item.bookPage);
          }
        }
        setBookmarkedPages(pages);
      })
      .catch(() => {
        // Non-blocking
      });
  }, [user, book.id]);

  useEffect(() => {
    onClassModeChange?.(classMode);
    return () => onClassModeChange?.(false);
  }, [classMode, onClassModeChange]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Load PDF document
  useEffect(() => {
    let cancelled = false;
    setLoadingDoc(true);
    setViewerError(null);
    pdfDocRef.current = null;

    if (book.fileType === 'image') {
      setNumPages(1);
      setCurrentPage(1);
      setLoadingDoc(false);
      return;
    }

    const loadingTask = pdfjsLib.getDocument({ url: book.fileUrl });
    loadingTask.promise
      .then((pdf) => {
        if (cancelled) {
          void pdf.cleanup();
          return;
        }
        pdfDocRef.current = pdf;
        setNumPages(pdf.numPages);
        const bounded = Math.min(Math.max(1, initialPage), pdf.numPages);
        setCurrentPage(bounded);
        setJumpInput(String(bounded));
        setLoadingDoc(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('PDF load error:', err);
        setViewerError(
          'Unable to load this PDF inside the viewer. Ensure Firebase Storage CORS allows reading from this domain.'
        );
        setLoadingDoc(false);
      });

    return () => {
      cancelled = true;
      if (pdfDocRef.current) {
        void pdfDocRef.current.cleanup();
        pdfDocRef.current = null;
      }
      void loadingTask.destroy();
    };
  }, [book.id, book.fileUrl, book.fileType, initialPage]);

  // Render current PDF page + extract text for Large Text mode
  const renderPage = useCallback(async () => {
    if (book.fileType !== 'pdf' || !pdfDocRef.current) return;
    const pdf = pdfDocRef.current;
    setRenderingPage(true);

    try {
      const page = await pdf.getPage(currentPage);

      // Extract text for Large-Text accessible mode
      try {
        const textContent = await page.getTextContent();
        const combined = textContent.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        setExtractedText(combined);
      } catch {
        setExtractedText('');
      }

      if (largeTextMode) {
        setRenderingPage(false);
        return;
      }

      const canvas = canvasRef.current;
      if (!canvas) {
        setRenderingPage(false);
        return;
      }

      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }

      const dpr = window.devicePixelRatio || 1;
      const viewport = page.getViewport({ scale: zoom });
      const context = canvas.getContext('2d');
      if (!context) {
        setRenderingPage(false);
        return;
      }

      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      const renderTask = page.render({
        canvasContext: context,
        viewport,
        canvas,
      });
      renderTaskRef.current = renderTask;
      await renderTask.promise;
    } catch (err) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'name' in err &&
        (err as { name: string }).name === 'RenderingCancelledException'
      ) {
        return;
      }
      console.error('Page render error:', err);
    } finally {
      setRenderingPage(false);
    }
  }, [book.fileType, currentPage, zoom, largeTextMode]);

  useEffect(() => {
    if (!loadingDoc && !viewerError) {
      void renderPage();
    }
  }, [loadingDoc, viewerError, renderPage]);

  // Save Continue Reading progress automatically (debounced 1s)
  useEffect(() => {
    if (!user || loadingDoc || viewerError) return;
    const timer = window.setTimeout(() => {
      void saveBookProgress(user.uid, {
        bookId: book.id,
        bookTitle: book.title,
        currentPage,
        totalPages: numPages,
      }).catch((err) => console.error('Failed saving book progress:', err));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [user, book.id, book.title, currentPage, numPages, loadingDoc, viewerError]);

  const goToPage = (pageNum: number) => {
    const clamped = Math.min(Math.max(1, pageNum), numPages);
    setCurrentPage(clamped);
    setJumpInput(String(clamped));
  };

  const handleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  const isCurrentPageBookmarked = bookmarkedPages.has(currentPage);

  const handleBookmarkPage = async () => {
    if (!user) {
      setBookmarkMessage('Please sign in to bookmark book pages.');
      return;
    }
    try {
      const safeId = `book_${book.id.replace(/[^a-zA-Z0-9_-]/g, '')}_${currentPage}`;
      if (isCurrentPageBookmarked) {
        await removeBookmark(user.uid, safeId);
        setBookmarkedPages((prev) => {
          const next = new Set(prev);
          next.delete(currentPage);
          return next;
        });
        setBookmarkMessage(`Removed bookmark for page ${currentPage}.`);
      } else {
        await upsertBookmark(user.uid, safeId, {
          type: 'book',
          title: `${book.title} — Page ${currentPage}`,
          subtitle: `${book.category} · ${book.language}${book.author ? ` · ${book.author}` : ''}`,
          bookId: book.id,
          bookPage: currentPage,
        });
        setBookmarkedPages((prev) => new Set(prev).add(currentPage));
        setBookmarkMessage(`Bookmarked page ${currentPage}.`);
      }
      window.setTimeout(() => setBookmarkMessage(null), 3000);
    } catch {
      setBookmarkMessage('Could not update bookmark. Please try again.');
    }
  };

  const themeSurface =
    viewerTheme === 'sepia'
      ? 'bg-[#211A11] text-[#EFE0C6]'
      : 'bg-[#0A1F1B] text-[#EAF3EE]';

  const toolbarTheme =
    viewerTheme === 'sepia'
      ? 'bg-[#2C2318] text-[#EFE0C6] border-[#4A3C2A]'
      : 'bg-[#0E3029] text-[#EAF3EE] border-[#2A3230]';

  return (
    <div
      ref={containerRef}
      className={`${
        classMode ? 'fixed inset-0 z-[60]' : 'rounded-lg border border-dark-outline-variant overflow-hidden'
      } flex flex-col h-full min-h-[75vh] ${themeSurface}`}
    >
      {/* Viewer Control Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b ${toolbarTheme}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {!classMode && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-DEFAULT border border-current/20 font-label text-label-sm hover:opacity-80 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_back
              </span>
              <span>Back</span>
            </button>
          )}
          <div className="min-w-0">
            <h2 className="font-headline text-headline-sm truncate">{book.title}</h2>
            {!classMode && (
              <p className="text-body-sm opacity-75 truncate">
                {book.category} · {book.language}
                {book.author ? ` · ${book.author}` : ''}
              </p>
            )}
          </div>
        </div>

        {/* Navigation + Zoom + Modes */}
        <div className="flex flex-wrap items-center gap-2">
          {book.fileType === 'pdf' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage <= 1}
                aria-label="Previous page"
                className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-DEFAULT border border-current/20 disabled:opacity-40 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  chevron_left
                </span>
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = parseInt(jumpInput, 10);
                  if (!Number.isNaN(parsed)) goToPage(parsed);
                }}
                className="flex items-center gap-1"
              >
                <input
                  type="number"
                  min={1}
                  max={numPages}
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value)}
                  aria-label="Jump to page number"
                  className="w-16 min-h-[40px] px-2 text-center rounded-DEFAULT border border-current/20 bg-transparent text-body-sm tabular-nums"
                />
                <span className="text-body-sm opacity-75 tabular-nums">/ {numPages}</span>
              </form>

              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage >= numPages}
                aria-label="Next page"
                className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-DEFAULT border border-current/20 disabled:opacity-40 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  chevron_right
                </span>
              </button>
            </div>
          )}

          {/* Zoom */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                largeTextMode
                  ? setLargeTextSize((s) => Math.max(16, s - 2))
                  : setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))
              }
              aria-label="Zoom out"
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-DEFAULT border border-current/20 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                zoom_out
              </span>
            </button>
            <span className="text-body-sm font-semibold px-1.5 tabular-nums">
              {largeTextMode ? `${largeTextSize}px` : `${Math.round(zoom * 100)}%`}
            </span>
            <button
              type="button"
              onClick={() =>
                largeTextMode
                  ? setLargeTextSize((s) => Math.min(44, s + 2))
                  : setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))
              }
              aria-label="Zoom in"
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-DEFAULT border border-current/20 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                zoom_in
              </span>
            </button>
          </div>

          {/* Dark Theme Switch (Emerald Dark / Night Sepia) */}
          <div className="flex items-center gap-1 p-1 rounded-DEFAULT border border-current/20">
            {(['dark', 'sepia'] as ViewerTheme[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setViewerTheme(t)}
                className={`px-2.5 py-1 rounded-sm font-label text-label-sm capitalize cursor-pointer ${
                  viewerTheme === t
                    ? 'bg-[#E8C77A] text-[#0E3029]'
                    : 'opacity-80 hover:opacity-100'
                }`}
              >
                {t === 'sepia' ? 'Night Sepia' : 'Dark'}
              </button>
            ))}
          </div>

          {book.fileType === 'pdf' && !largeTextMode && (
            <button
              type="button"
              onClick={() => setInvertPdf((prev) => !prev)}
              aria-pressed={invertPdf}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-DEFAULT border font-label text-label-sm cursor-pointer ${
                invertPdf
                  ? 'bg-[#14473D] text-[#EAF3EE] border-[#84B5A8]/40'
                  : 'border-current/20 opacity-85 hover:opacity-100'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                contrast
              </span>
              <span>{invertPdf ? 'Night Page' : 'Original Page'}</span>
            </button>
          )}

          {/* Large-Text Option */}
          {book.fileType === 'pdf' && (
            <button
              type="button"
              onClick={() => setLargeTextMode((prev) => !prev)}
              aria-pressed={largeTextMode}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-DEFAULT border font-label text-label-sm cursor-pointer ${
                largeTextMode
                  ? 'bg-[#14473D] text-[#EAF3EE] border-[#84B5A8]/40'
                  : 'border-current/20 opacity-85 hover:opacity-100'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                text_fields
              </span>
              <span>Large Text</span>
            </button>
          )}

          {/* Bookmark Page */}
          <button
            type="button"
            onClick={() => void handleBookmarkPage()}
            className={`btn-interactive inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-DEFAULT border font-label text-label-sm cursor-pointer ${
              isCurrentPageBookmarked
                ? 'bg-[#E8C77A] text-[#0E3029] border-[#E8C77A]'
                : 'border-current/20'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {isCurrentPageBookmarked ? 'bookmark' : 'bookmark_add'}
            </span>
            <span className="hidden sm:inline">
              {isCurrentPageBookmarked ? 'Saved' : 'Bookmark'}
            </span>
          </button>

          {/* Class Mode */}
          <button
            type="button"
            onClick={() => setClassMode((prev) => !prev)}
            aria-pressed={classMode}
            className={`btn-interactive inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-DEFAULT font-label text-label-sm cursor-pointer ${
              classMode
                ? 'bg-[#E8C77A] text-[#0E3029]'
                : 'bg-[#14473D] text-[#EAF3EE]'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {classMode ? 'fullscreen_exit' : 'cast_for_education'}
            </span>
            <span>{classMode ? 'Exit Class Mode' : 'Class Mode'}</span>
          </button>

          {/* Browser Fullscreen */}
          <button
            type="button"
            onClick={() => void handleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="btn-interactive inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-DEFAULT border border-current/20 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {isFullscreen ? 'close_fullscreen' : 'fullscreen'}
            </span>
          </button>
        </div>
      </div>

      {bookmarkMessage && (
        <div
          role="status"
          className="px-4 py-2 text-body-sm bg-[#14473D] text-[#EAF3EE] text-center"
        >
          {bookmarkMessage}
        </div>
      )}

      {/* Main Viewer Canvas / Image / Large Text Area */}
      <div className="flex-1 overflow-auto p-4 lg:p-8 flex justify-center items-start">
        {loadingDoc ? (
          <div className="py-16 text-center">
            <p className="text-body-lg">Loading book viewer...</p>
          </div>
        ) : viewerError ? (
          <div className="max-w-lg my-12 p-6 rounded-md border border-current/20 text-center flex flex-col gap-3">
            <p className="text-body-md font-semibold">{viewerError}</p>
          </div>
        ) : book.fileType === 'image' ? (
          <div className="flex justify-center">
            <img
              src={book.fileUrl}
              alt={book.title}
              referrerPolicy="no-referrer"
              decoding="async"
              style={{ width: `${Math.round(zoom * 600)}px`, maxWidth: '100%' }}
              className="rounded-sm shadow-md object-contain"
            />
          </div>
        ) : largeTextMode ? (
          <div
            dir="auto"
            style={{ fontSize: `${largeTextSize}px`, lineHeight: 1.85 }}
            className="max-w-3xl w-full p-6 lg:p-10 rounded-md border border-current/15 shadow-sm"
          >
            {extractedText ? (
              <p className="whitespace-pre-wrap font-arabic">{extractedText}</p>
            ) : (
              <p className="text-body-md opacity-80">
                This PDF page appears to be a scanned image with no selectable text layer. Switch
                off Large Text mode to view the scanned page directly and use Zoom.
              </p>
            )}
          </div>
        ) : (
          <div className="relative flex flex-col items-center gap-3">
            {renderingPage && (
              <span className="text-body-sm opacity-75">Rendering page {currentPage}...</span>
            )}
            <canvas
              ref={canvasRef}
              className={`rounded-sm shadow-md max-w-full h-auto ${
                invertPdf ? 'invert hue-rotate-180 contrast-95' : ''
              } ${viewerTheme === 'sepia' ? 'sepia-[.28] contrast-95' : ''}`}
            />
          </div>
        )}
      </div>
    </div>
  );
}
