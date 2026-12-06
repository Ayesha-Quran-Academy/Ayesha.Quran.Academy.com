import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  AdminPushStatus,
  ForegroundBookingAlertPayload,
  formatTrialBookingSummary,
  getNotificationPermissionState,
  playBookingChime,
  subscribeForegroundAdminMessages,
  syncAdminFcmToken,
} from '../lib/adminNotifications';
import {
  createBookWithUpload,
  deleteBookAndFiles,
  fetchAdminCounts,
  fetchAllUsersAdmin,
  fetchBooks,
  fetchQuranReportsAdmin,
  subscribeTrialBookingsAdmin,
  toggleUserDisabledAdmin,
  updateBookMetadata,
  updateReportStatusAdmin,
  updateTrialBookingStatusAdmin,
} from '../lib/firestoreService';
import { useRouter } from '../lib/router';
import {
  BOOK_CATEGORIES,
  BOOK_LANGUAGES,
  BookCategory,
  BookLanguage,
  LibraryBook,
  QuranErrorReport,
  TrialBooking,
  TrialBookingStatus,
  UserProfile,
} from '../types/models';

type AdminTab = 'books' | 'bookings' | 'users' | 'reports';

const MAX_MAIN_FILE_BYTES = 50 * 1024 * 1024;
const MAX_COVER_FILE_BYTES = 10 * 1024 * 1024;

const BOOKING_STATUS_OPTIONS: Array<{ value: TrialBookingStatus; label: string }> = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'trial_started', label: 'Trial Started' },
  { value: 'completed', label: 'Completed' },
];

function formatBookingStatusLabel(status: TrialBookingStatus): string {
  switch (status) {
    case 'new':
      return 'New';
    case 'contacted':
      return 'Contacted';
    case 'trial_started':
      return 'Trial Started';
    case 'completed':
      return 'Completed';
    case 'booked':
      return 'Booked';
    case 'closed':
      return 'Closed';
    default:
      return status;
  }
}

export function AdminPage() {
  const { user, profile, isAdmin, authReady } = useAuth();
  const { navigate, search } = useRouter();
  const {
    isInstalled,
    isInstallable,
    isIOS,
    showIOSGuide,
    setShowIOSGuide,
    showAndroidFallbackGuide,
    setShowAndroidFallbackGuide,
    installPwaOnly,
    statusMessage: installStatusMessage,
  } = usePWAInstall();

  const mainFileInputRef = useRef<HTMLInputElement>(null);
  const coverFileInputRef = useRef<HTMLInputElement>(null);
  const knownBookingIdsRef = useRef<Set<string> | null>(null);
  const alertedBookingIdsRef = useRef<Set<string>>(new Set());
  const lastAnonymousAlertAtRef = useRef<number>(0);

  const [activeTab, setActiveTab] = useState<AdminTab>(() => {
    const params = new URLSearchParams(search);
    const t = params.get('tab');
    return t === 'bookings' || t === 'users' || t === 'reports' || t === 'books' ? t : 'books';
  });
  const [highlightedBookingId, setHighlightedBookingId] = useState<string | null>(() => {
    const params = new URLSearchParams(search);
    return params.get('booking');
  });

  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [trialBookings, setTrialBookings] = useState<TrialBooking[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<QuranErrorReport[]>([]);
  const [stats, setStats] = useState({ totalUsers: 0, totalBooks: 0, totalUploads: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [bookingSearch, setBookingSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingBookId, setDeletingBookId] = useState<string | null>(null);
  const [togglingUid, setTogglingUid] = useState<string | null>(null);
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);

  // Admin Push Notification state
  const [pushStatus, setPushStatus] = useState<AdminPushStatus>(() => {
    const perm = getNotificationPermissionState();
    return perm === 'unsupported' ? 'unsupported' : perm;
  });
  const [pushNotice, setPushNotice] = useState<string | null>(null);
  const [enablingPush, setEnablingPush] = useState(false);
  const [bookingToast, setBookingToast] = useState<ForegroundBookingAlertPayload | null>(null);

  // Form state for uploading / editing a book
  const [editingBook, setEditingBook] = useState<LibraryBook | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState<BookCategory>('Quran');
  const [language, setLanguage] = useState<BookLanguage>('Urdu');
  const [description, setDescription] = useState('');
  const [mainFile, setMainFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Sync tab & highlighted booking from URL query parameters (?tab=bookings&booking=...)
  useEffect(() => {
    const params = new URLSearchParams(search);
    const tabParam = params.get('tab');
    if (
      tabParam === 'books' ||
      tabParam === 'bookings' ||
      tabParam === 'users' ||
      tabParam === 'reports'
    ) {
      setActiveTab(tabParam);
    }
    const bookingParam = params.get('booking');
    if (bookingParam) {
      setHighlightedBookingId(bookingParam);
    }
  }, [search]);

  // Redirect non-admins to home
  useEffect(() => {
    if (authReady && !isAdmin) {
      navigate('/');
    }
  }, [authReady, isAdmin, navigate]);

  const triggerForegroundBookingAlert = useCallback(
    (payload: ForegroundBookingAlertPayload) => {
      if (payload.bookingId) {
        if (alertedBookingIdsRef.current.has(payload.bookingId)) return;
        alertedBookingIdsRef.current.add(payload.bookingId);
      } else {
        const now = Date.now();
        if (now - lastAnonymousAlertAtRef.current < 4000) return;
        lastAnonymousAlertAtRef.current = now;
      }

      void playBookingChime();
      setBookingToast(payload);
    },
    []
  );

  // Automatically hide top toast after 12 seconds unless replaced
  useEffect(() => {
    if (!bookingToast) return undefined;
    const timer = window.setTimeout(() => {
      setBookingToast(null);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [bookingToast]);

  const handleEnableNotifications = useCallback(
    async (requestPermission: boolean) => {
      if (!user) return;
      setEnablingPush(true);
      const adminName =
        profile?.name || user.displayName || user.email?.split('@')[0] || 'Academy Admin';
      const email = user.email || '';

      const res = await syncAdminFcmToken({
        uid: user.uid,
        adminName,
        email,
        requestPermission,
        forceSync: requestPermission,
      });

      setPushStatus(res.status);
      setPushNotice(res.message);
      setEnablingPush(false);
    },
    [profile?.name, user]
  );

  // Auto-sync FCM token if already granted, or prompt on first admin visit if browser allows
  useEffect(() => {
    if (!authReady || !isAdmin || !user) return;
    const perm = getNotificationPermissionState();
    if (perm === 'granted') {
      void handleEnableNotifications(false);
    } else {
      setPushStatus(perm);
    }
  }, [authReady, isAdmin, user, handleEnableNotifications]);

  // Subscribe to FCM foreground messages while Admin Panel is open
  useEffect(() => {
    if (!authReady || !isAdmin) return undefined;
    let unsub: (() => void) | undefined;
    let active = true;

    void subscribeForegroundAdminMessages((payload) => {
      if (active) {
        triggerForegroundBookingAlert(payload);
      }
    }).then((fn) => {
      if (!active) {
        fn();
      } else {
        unsub = fn;
      }
    });

    return () => {
      active = false;
      unsub?.();
    };
  }, [authReady, isAdmin, triggerForegroundBookingAlert]);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [booksRes, usersRes, reportsRes, countsRes] = await Promise.allSettled([
      fetchBooks(),
      fetchAllUsersAdmin(),
      fetchQuranReportsAdmin(),
      fetchAdminCounts(),
    ]);

    const failures: string[] = [];

    const nextBooks = booksRes.status === 'fulfilled' ? booksRes.value : [];
    if (booksRes.status === 'rejected') {
      failures.push('Books catalog could not load');
    } else {
      setBooks(nextBooks);
    }

    const nextUsers = usersRes.status === 'fulfilled' ? usersRes.value : [];
    if (usersRes.status === 'rejected') {
      failures.push('User directory could not load');
    } else {
      setUsers(nextUsers);
    }

    if (reportsRes.status === 'rejected') {
      failures.push('Quran reports could not load');
    } else {
      setReports(reportsRes.value);
    }

    const counts =
      countsRes.status === 'fulfilled'
        ? countsRes.value
        : { totalUsers: nextUsers.length, totalBooks: nextBooks.length };

    const coverUploads = nextBooks.filter((b) => Boolean(b.coverStoragePath)).length;
    setStats({
      totalUsers: Math.max(counts.totalUsers, nextUsers.length),
      totalBooks: Math.max(counts.totalBooks, nextBooks.length),
      totalUploads: nextBooks.length + coverUploads,
    });

    if (failures.length > 0) {
      setError(
        `${failures.join('. ')}. Check that Firestore & Storage rules are deployed and your admin email is verified.`
      );
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAdminData();
    }
  }, [authReady, isAdmin, loadAdminData]);

  // Real-time Firestore listener for Free Trial Bookings (also triggers foreground chime & toast)
  useEffect(() => {
    if (!authReady || !isAdmin) return undefined;
    const unsubscribe = subscribeTrialBookingsAdmin(
      (list) => {
        const sorted = [...list].sort((a, b) => {
          const ta = a.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
          const tb = b.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
          return tb - ta;
        });

        if (knownBookingIdsRef.current === null) {
          knownBookingIdsRef.current = new Set(sorted.map((b) => b.id));
        } else {
          for (const booking of sorted) {
            if (!knownBookingIdsRef.current.has(booking.id)) {
              knownBookingIdsRef.current.add(booking.id);
              if (booking.status === 'new') {
                const summary = formatTrialBookingSummary(booking);
                triggerForegroundBookingAlert({
                  bookingId: booking.id,
                  title: summary.title,
                  body: summary.body,
                  url: `./admin?tab=bookings&booking=${encodeURIComponent(booking.id)}`,
                });
              }
            }
          }
        }

        setTrialBookings(sorted);
      },
      (err) => setError((prev) => prev || err.message)
    );
    return () => {
      unsubscribe();
      knownBookingIdsRef.current = null;
    };
  }, [authReady, isAdmin, triggerForegroundBookingAlert]);

  const resetForm = () => {
    setEditingBook(null);
    setTitle('');
    setAuthor('');
    setCategory('Quran');
    setLanguage('Urdu');
    setDescription('');
    setMainFile(null);
    setCoverFile(null);
    if (mainFileInputRef.current) mainFileInputRef.current.value = '';
    if (coverFileInputRef.current) coverFileInputRef.current.value = '';
  };

  const handleEditStart = (book: LibraryBook) => {
    setEditingBook(book);
    setTitle(book.title);
    setAuthor(book.author);
    setCategory(book.category);
    setLanguage(book.language);
    setDescription(book.description || '');
    setMainFile(null);
    setCoverFile(null);
    if (mainFileInputRef.current) mainFileInputRef.current.value = '';
    if (coverFileInputRef.current) coverFileInputRef.current.value = '';
    setStatusMessage(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBookSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);

    if (!title.trim()) {
      setError('Please enter a book or resource title.');
      return;
    }
    if (!editingBook && !mainFile) {
      setError('Please choose a PDF file or image to upload.');
      return;
    }
    if (mainFile && mainFile.size === 0) {
      setError('The selected PDF or image file is empty (0 bytes).');
      return;
    }
    if (mainFile && mainFile.size >= MAX_MAIN_FILE_BYTES) {
      setError('Main PDF or image must be smaller than 50 MB.');
      return;
    }
    if (coverFile && coverFile.size >= MAX_COVER_FILE_BYTES) {
      setError('Cover image must be smaller than 10 MB.');
      return;
    }

    setUploading(true);
    try {
      const savedTitle = title.trim();
      if (editingBook) {
        await updateBookMetadata(
          editingBook,
          { title, author, category, language, description },
          mainFile,
          coverFile
        );
        setStatusMessage(`Updated "${savedTitle}" successfully.`);
      } else if (mainFile) {
        await createBookWithUpload(
          mainFile,
          coverFile,
          { title, author, category, language, description },
          user.uid
        );
        setStatusMessage(`Uploaded "${savedTitle}" to the library.`);
      }
      resetForm();
      await loadAdminData();
    } catch (err) {
      setError(
        err instanceof Error
          ? `Upload failed: ${err.message}`
          : 'Could not save book. Please verify Firebase Storage rules and try again.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteBook = async (book: LibraryBook) => {
    setError(null);
    setStatusMessage(null);
    setDeletingBookId(book.id);
    try {
      await deleteBookAndFiles(book);
      setConfirmDeleteId(null);
      setStatusMessage(`Deleted "${book.title}".`);
      if (editingBook?.id === book.id) resetForm();
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete book.');
    } finally {
      setDeletingBookId(null);
    }
  };

  const handleToggleUserDisabled = async (targetUser: UserProfile) => {
    if (targetUser.uid === user?.uid) {
      setError('You cannot disable your own active administrator account.');
      return;
    }
    setError(null);
    setStatusMessage(null);
    setTogglingUid(targetUser.uid);
    try {
      await toggleUserDisabledAdmin(targetUser.uid, !targetUser.disabled);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === targetUser.uid ? { ...u, disabled: !targetUser.disabled } : u
        )
      );
      setStatusMessage(
        `${targetUser.name} has been ${!targetUser.disabled ? 'disabled' : 're-enabled'}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user status.');
    } finally {
      setTogglingUid(null);
    }
  };

  const handleReportStatus = async (report: QuranErrorReport) => {
    const nextStatus = report.status === 'open' ? 'reviewed' : 'open';
    try {
      await updateReportStatusAdmin(report.id, nextStatus);
      setReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, status: nextStatus } : r))
      );
      setStatusMessage(
        `Marked Surah ${report.surahNumber}, Ayah ${report.ayahNumber} report as ${nextStatus}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update report status.');
    }
  };

  const handleBookingStatusChange = async (
    booking: TrialBooking,
    nextStatus: TrialBookingStatus
  ) => {
    if (booking.status === nextStatus) return;
    setError(null);
    setStatusMessage(null);
    setUpdatingBookingId(booking.id);
    try {
      await updateTrialBookingStatusAdmin(booking.id, nextStatus);
      setTrialBookings((prev) =>
        prev.map((b) => (b.id === booking.id ? { ...b, status: nextStatus } : b))
      );
      setStatusMessage(
        `Marked trial request from "${booking.name}" as ${formatBookingStatusLabel(nextStatus)}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update booking status.');
    } finally {
      setUpdatingBookingId(null);
    }
  };

  const newBookingsCount = useMemo(
    () => trialBookings.filter((b) => b.status === 'new').length,
    [trialBookings]
  );

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    if (!q) return trialBookings;
    return trialBookings.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.country.toLowerCase().includes(q) ||
        b.email.toLowerCase().includes(q)
    );
  }, [trialBookings, bookingSearch]);

  const filteredBooks = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.language.toLowerCase().includes(q)
    );
  }, [books, catalogSearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  if (!authReady || !isAdmin) {
    return (
      <section className="py-16 px-gutter-md text-center bg-light-surface dark:bg-dark-surface min-h-[65vh]">
        <p className="text-body-md text-light-outline dark:text-dark-outline">
          Checking administrator permissions...
        </p>
      </section>
    );
  }

  return (
    <section className="py-10 lg:py-14 bg-light-surface dark:bg-dark-surface min-h-[75vh]">
      {/* Foreground Admin Booking Notification Toast */}
      {bookingToast && (
        <div
          id="admin-booking-toast"
          role="status"
          aria-live="assertive"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,520px)] bg-brand-dark-green border border-gold-on-dark/60 text-dark-on-surface rounded-lg shadow-2xl p-4 flex items-start justify-between gap-3 page-enter"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="material-symbols-outlined text-[24px] text-gold-on-dark shrink-0 mt-0.5"
              aria-hidden="true"
            >
              notifications_active
            </span>
            <div className="flex flex-col gap-0.5 min-w-0">
              <p className="font-label text-label-lg text-gold-on-dark">
                New booking received ✅
              </p>
              <p className="text-body-sm text-dark-on-surface/90 break-words">
                {bookingToast.body}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('bookings');
                if (bookingToast.bookingId) {
                  setHighlightedBookingId(bookingToast.bookingId);
                }
                setBookingToast(null);
              }}
              className="btn-interactive min-h-[36px] px-3 py-1 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-sm cursor-pointer"
            >
              View
            </button>
            <button
              type="button"
              onClick={() => setBookingToast(null)}
              aria-label="Dismiss notification"
              className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT text-dark-outline hover:text-dark-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>
      )}

      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Admin Dashboard
            </h1>
            <p className="text-body-md text-light-outline dark:text-dark-outline">
              Manage free trial requests, library resources, student accounts, and script reports.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadAdminData()}
              className="btn-interactive inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-DEFAULT border border-dark-outline-variant bg-dark-surface-card text-dark-on-surface font-label text-label-sm hover:bg-dark-surface-muted disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                refresh
              </span>
              <span>{loading ? 'Refreshing...' : 'Refresh Data'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/library')}
              className="btn-interactive inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-DEFAULT border border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                auto_stories
              </span>
              <span>View Public Library</span>
            </button>
          </div>
        </div>

        {/* Admin-Only Phone Push Notifications & Home Screen App Card */}
        <div
          id="admin-notifications-panel"
          className="bg-brand-dark-green/70 border border-gold-on-dark/35 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-full bg-brand-green/60 border border-gold-on-dark/40 flex items-center justify-center text-gold-on-dark shrink-0">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                {pushStatus === 'granted' ? 'notifications_active' : 'notifications'}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-headline text-headline-sm text-gold-on-dark">
                  Admin Phone Notifications &amp; App
                </h2>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide ${
                    pushStatus === 'granted'
                      ? 'bg-gold-on-dark text-on-gold-dark'
                      : pushStatus === 'denied'
                      ? 'bg-dark-error/20 text-dark-error border border-dark-error/40'
                      : 'bg-dark-surface-muted text-dark-on-surface border border-dark-outline-variant'
                  }`}
                >
                  {pushStatus === 'granted'
                    ? 'Active'
                    : pushStatus === 'local-only'
                    ? 'Chime Active'
                    : pushStatus === 'denied'
                    ? 'Blocked'
                    : pushStatus === 'unsupported'
                    ? 'Browser Restricted'
                    : 'Permission Needed'}
                </span>
              </div>
              <p className="text-body-sm text-dark-on-surface/85">
                {pushNotice ||
                  (pushStatus === 'granted'
                    ? 'Push alerts and sound chime are active for every new free trial booking.'
                    : 'Allow notifications on your phone so every form or chatbot booking alerts you immediately.')}
              </p>
              {installStatusMessage && (
                <p className="text-body-sm text-gold-on-dark">{installStatusMessage}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {pushStatus !== 'granted' && pushStatus !== 'unsupported' && (
              <button
                type="button"
                disabled={enablingPush}
                onClick={() => void handleEnableNotifications(true)}
                className="btn-interactive inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-sm hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  notifications_active
                </span>
                <span>{enablingPush ? 'Enabling...' : 'Allow Notifications'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void playBookingChime()}
              className="btn-interactive inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-DEFAULT border border-gold-on-dark/40 bg-dark-surface/70 text-dark-on-surface font-label text-label-sm hover:border-gold-on-dark cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                volume_up
              </span>
              <span>Test Chime Sound</span>
            </button>

            {!isInstalled && (
              <button
                type="button"
                onClick={() => void installPwaOnly()}
                className="btn-interactive inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-DEFAULT border border-dark-outline-variant bg-dark-surface text-dark-on-surface font-label text-label-sm hover:border-gold-on-dark cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  install_mobile
                </span>
                <span>Install Admin App</span>
              </button>
            )}
          </div>
        </div>

        {/* Admin App Home Screen Install Guide (iOS / Android) */}
        {(showIOSGuide || showAndroidFallbackGuide) && (
          <div className="bg-dark-surface-card border border-gold-on-dark/40 rounded-md p-4 flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1 text-body-sm text-dark-on-surface">
              <strong className="text-gold-on-dark">
                {showIOSGuide
                  ? 'Install Admin Panel on iPhone / iPad:'
                  : 'Install Admin Panel on Android Home Screen:'}
              </strong>
              <span>
                {showIOSGuide
                  ? 'In Safari, tap the Share button at the bottom, choose "Add to Home Screen", open the installed app, and tap "Allow Notifications".'
                  : 'In Chrome menu (⋮), tap "Add to Home screen" or "Install app" to keep Admin Panel on your phone home screen.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowIOSGuide(false);
                setShowAndroidFallbackGuide(false);
              }}
              aria-label="Close install instructions"
              className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT text-dark-outline hover:text-dark-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        )}

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
          <div className="card-interactive bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-DEFAULT bg-light-surface-muted dark:bg-dark-surface-muted flex items-center justify-center text-light-primary dark:text-gold-on-dark shrink-0">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                group
              </span>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                Total Users
              </p>
              <p className="font-headline text-headline-md text-light-on-surface-card dark:text-dark-on-surface-card tabular-nums">
                {stats.totalUsers}
              </p>
            </div>
          </div>

          <div className="card-interactive bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-DEFAULT bg-light-surface-muted dark:bg-dark-surface-muted flex items-center justify-center text-light-primary dark:text-gold-on-dark shrink-0">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                menu_book
              </span>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                Total Books
              </p>
              <p className="font-headline text-headline-md text-light-on-surface-card dark:text-dark-on-surface-card tabular-nums">
                {stats.totalBooks}
              </p>
            </div>
          </div>

          <div className="card-interactive bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-DEFAULT bg-light-surface-muted dark:bg-dark-surface-muted flex items-center justify-center text-light-primary dark:text-gold-on-dark shrink-0">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                cloud_upload
              </span>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                Total Uploads
              </p>
              <p className="font-headline text-headline-md text-light-on-surface-card dark:text-dark-on-surface-card tabular-nums">
                {stats.totalUploads}
              </p>
            </div>
          </div>

          <div className="card-interactive bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-DEFAULT bg-light-surface-muted dark:bg-dark-surface-muted flex items-center justify-center text-light-primary dark:text-gold-on-dark shrink-0">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                event_available
              </span>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                Free Trial Requests
              </p>
              <p className="font-headline text-headline-md text-light-on-surface-card dark:text-dark-on-surface-card tabular-nums">
                {trialBookings.length}
                {newBookingsCount > 0 && (
                  <span className="ml-2 text-label-sm text-gold-on-dark">
                    ({newBookingsCount} unread)
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-DEFAULT self-start">
          <button
            type="button"
            onClick={() => setActiveTab('books')}
            className={`btn-interactive min-h-[40px] px-4 py-2 rounded-sm font-label text-label-sm cursor-pointer ${
              activeTab === 'books'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
            }`}
          >
            Books &amp; Uploads ({books.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bookings')}
            className={`btn-interactive inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-sm font-label text-label-sm cursor-pointer ${
              activeTab === 'bookings'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
            }`}
          >
            <span>Bookings ({trialBookings.length})</span>
            {newBookingsCount > 0 && (
              <span
                id="admin-unread-bookings-badge"
                className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-gold-on-dark text-on-gold-dark text-[11px] font-bold tabular-nums"
              >
                {newBookingsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`btn-interactive min-h-[40px] px-4 py-2 rounded-sm font-label text-label-sm cursor-pointer ${
              activeTab === 'users'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
            }`}
          >
            Manage Users ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`btn-interactive min-h-[40px] px-4 py-2 rounded-sm font-label text-label-sm cursor-pointer ${
              activeTab === 'reports'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
            }`}
          >
            Quran Reports ({reports.filter((r) => r.status === 'open').length} open)
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-DEFAULT bg-light-error/10 dark:bg-dark-error/15 border border-light-error/30 text-light-error dark:text-dark-error text-body-sm"
          >
            {error}
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="px-4 py-3 rounded-DEFAULT bg-light-surface-muted dark:bg-dark-surface-muted border border-light-primary/30 text-light-on-surface dark:text-dark-on-surface text-body-sm"
          >
            {statusMessage}
          </div>
        )}

        {activeTab === 'books' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Upload / Edit Form */}
            <div className="lg:col-span-5 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6">
              <div className="flex items-center justify-between gap-2 mb-5">
                <h2 className="font-headline text-headline-md text-light-on-surface-card dark:text-dark-on-surface-card">
                  {editingBook ? 'Edit Resource' : 'Upload Book or Image'}
                </h2>
                {editingBook && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="btn-interactive px-2.5 py-1 rounded-sm font-label text-label-sm text-light-primary dark:text-gold-on-dark hover:underline cursor-pointer"
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              <form onSubmit={handleBookSubmit} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Title *
                  </span>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Noorani Qaida (Colour Coded)"
                    className="min-h-[44px] px-4 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-dark-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Author / Compiler
                  </span>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="e.g. Maulana Noor Muhammad Ludhianvi"
                    className="min-h-[44px] px-4 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-dark-primary"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                      Category *
                    </span>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as BookCategory)}
                      className="min-h-[44px] px-3 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-dark-primary"
                    >
                      {BOOK_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                      Language *
                    </span>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as BookLanguage)}
                      className="min-h-[44px] px-3 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-dark-primary"
                    >
                      {BOOK_LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Description
                  </span>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short overview for students and teachers"
                    className="px-4 py-2.5 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-dark-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    PDF Book or Image File {editingBook ? '(optional when editing)' : '*'}
                  </span>
                  <input
                    ref={mainFileInputRef}
                    type="file"
                    accept=".pdf,application/pdf,image/*"
                    onChange={(e) => setMainFile(e.target.files?.[0] || null)}
                    className="text-body-sm text-light-on-surface dark:text-dark-on-surface file:mr-3 file:py-2 file:px-4 file:rounded-DEFAULT file:border-0 file:bg-light-surface-muted dark:file:bg-dark-surface-muted file:text-light-primary dark:file:text-gold-on-dark file:font-label file:cursor-pointer"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Cover Image (optional)
                  </span>
                  <input
                    ref={coverFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                    className="text-body-sm text-light-on-surface dark:text-dark-on-surface file:mr-3 file:py-2 file:px-4 file:rounded-DEFAULT file:border-0 file:bg-light-surface-muted dark:file:bg-dark-surface-muted file:text-light-primary dark:file:text-gold-on-dark file:font-label file:cursor-pointer"
                  />
                </label>

                <button
                  type="submit"
                  disabled={uploading}
                  className="btn-interactive mt-2 inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-DEFAULT bg-light-primary border border-gold-on-dark/35 text-light-on-primary font-label text-label-lg hover:bg-brand-dark-green disabled:opacity-60 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {editingBook ? 'save' : 'upload_file'}
                  </span>
                  <span>
                    {uploading
                      ? 'Uploading...'
                      : editingBook
                      ? 'Save Changes'
                      : 'Upload to Library'}
                  </span>
                </button>
              </form>
            </div>

            {/* Books Table / List */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Library Catalog ({filteredBooks.length})
                </h2>
                {books.length > 0 && (
                  <input
                    type="search"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Filter books..."
                    aria-label="Filter library catalog"
                    className="min-h-[40px] px-3.5 py-1.5 rounded-DEFAULT bg-dark-surface-card border border-dark-outline-variant text-body-sm text-dark-on-surface placeholder:text-dark-outline focus:outline-none focus:border-dark-primary"
                  />
                )}
              </div>

              {loading ? (
                <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-6">
                  <p className="text-body-md text-light-outline dark:text-dark-outline">
                    Loading uploaded resources...
                  </p>
                </div>
              ) : filteredBooks.length === 0 ? (
                <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-8 text-center">
                  <p className="text-body-md text-light-outline dark:text-dark-outline">
                    {books.length === 0
                      ? 'No books or images uploaded yet. Use the upload form to add your first PDF or study material.'
                      : 'No catalog items match your filter.'}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredBooks.map((book) => (
                    <article
                      key={book.id}
                      className="card-interactive bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        {book.coverUrl ? (
                          <img
                            src={book.coverUrl}
                            alt={book.title}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            className="w-14 h-18 object-cover rounded-sm border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-18 rounded-sm bg-light-surface-muted dark:bg-dark-surface-muted flex items-center justify-center text-light-primary dark:text-gold-on-dark shrink-0">
                            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                              {book.fileType === 'pdf' ? 'picture_as_pdf' : 'image'}
                            </span>
                          </div>
                        )}
                        <div className="min-w-0 flex flex-col gap-1">
                          <h3 className="font-headline text-headline-sm text-light-on-surface-card dark:text-dark-on-surface-card truncate">
                            {book.title}
                          </h3>
                          <p className="text-body-sm text-light-outline dark:text-dark-outline">
                            {book.category} · {book.language} ·{' '}
                            {book.fileType === 'pdf' ? 'PDF' : 'Image'}
                            {book.author ? ` · ${book.author}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => navigate(`/library?book=${encodeURIComponent(book.id)}`)}
                          className="btn-interactive min-h-[40px] px-3 py-1.5 rounded-DEFAULT border border-dark-outline-variant text-dark-primary font-label text-label-sm hover:bg-dark-surface-muted cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditStart(book)}
                          className="btn-interactive min-h-[40px] px-3.5 py-1.5 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-card dark:text-dark-on-surface-card font-label text-label-sm hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted cursor-pointer"
                        >
                          Edit
                        </button>
                        {confirmDeleteId === book.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingBookId === book.id}
                              onClick={() => void handleDeleteBook(book)}
                              className="btn-interactive min-h-[40px] px-3 py-1.5 rounded-DEFAULT bg-dark-error/20 border border-dark-error/50 text-dark-error font-label text-label-sm cursor-pointer disabled:opacity-50"
                            >
                              {deletingBookId === book.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="btn-interactive min-h-[40px] px-2.5 py-1.5 rounded-DEFAULT border border-dark-outline-variant text-dark-outline font-label text-label-sm cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(book.id)}
                            className="btn-interactive min-h-[40px] px-3.5 py-1.5 rounded-DEFAULT text-light-error dark:text-dark-error hover:bg-light-error/10 dark:hover:bg-dark-error/15 font-label text-label-sm cursor-pointer"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'bookings' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-headline text-headline-md text-dark-on-surface">
                  Bookings ({filteredBookings.length})
                </h2>
                {newBookingsCount > 0 && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-gold-on-dark/20 border border-gold-on-dark/50 text-gold-on-dark font-label text-label-sm">
                    {newBookingsCount} Unread New
                  </span>
                )}
              </div>
              {trialBookings.length > 0 && (
                <input
                  type="search"
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  placeholder="Search by name, phone, country..."
                  aria-label="Search free trial requests"
                  className="min-h-[40px] px-3.5 py-1.5 rounded-DEFAULT bg-dark-surface-card border border-dark-outline-variant text-body-sm text-dark-on-surface placeholder:text-dark-outline focus:outline-none focus:border-dark-primary"
                />
              )}
            </div>

            {filteredBookings.length === 0 ? (
              <div className="bg-dark-surface-card border border-dark-outline-variant rounded-md p-8 text-center">
                <p className="text-body-md text-dark-outline">
                  {trialBookings.length === 0
                    ? 'No free trial booking requests received yet. Bookings from the Trial Form and Academy Assistant appear here live.'
                    : 'No matching trial requests found for that search.'}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {filteredBookings.map((booking) => {
                  const waDigits = booking.phone.replace(/[^0-9]/g, '');
                  const createdLabel = booking.createdAt?.toDate
                    ? booking.createdAt.toDate().toLocaleString()
                    : 'Just now';
                  const isHighlighted = highlightedBookingId === booking.id;
                  return (
                    <article
                      key={booking.id}
                      className={`card-interactive bg-dark-surface-card rounded-md p-5 flex flex-col gap-4 border ${
                        isHighlighted || booking.status === 'new'
                          ? 'border-gold-on-dark/70 ring-1 ring-gold-on-dark/25'
                          : 'border-dark-outline-variant'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-headline text-headline-sm text-dark-on-surface-card">
                              {booking.name}
                            </h3>
                            {booking.status === 'new' && (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-gold-on-dark text-on-gold-dark text-[11px] font-bold tracking-wide uppercase">
                                New
                              </span>
                            )}
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-DEFAULT bg-dark-surface-muted border border-dark-outline-variant text-body-sm text-dark-on-surface">
                              {formatBookingStatusLabel(booking.status)}
                            </span>
                          </div>
                          <p className="text-body-sm text-dark-outline">
                            Submitted: {createdLabel}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={`tel:${booking.phone}`}
                            className="btn-interactive inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-DEFAULT border border-dark-outline-variant bg-dark-surface text-dark-on-surface font-label text-label-sm hover:border-gold-on-dark hover:text-gold-on-dark"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              call
                            </span>
                            <span>Call</span>
                          </a>
                          <a
                            href={`https://wa.me/${waDigits}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-interactive inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-DEFAULT bg-brand-green border border-gold-on-dark/50 text-light-on-primary font-label text-label-sm hover:bg-brand-dark-green"
                          >
                            <span className="material-symbols-outlined text-[16px] text-gold-on-dark" aria-hidden="true">
                              chat
                            </span>
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      </div>

                      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-DEFAULT bg-dark-surface border border-dark-outline-variant/60 text-body-sm">
                        <div>
                          <dt className="text-dark-outline font-label text-[12px]">Phone / WhatsApp</dt>
                          <dd className="text-dark-on-surface font-semibold">{booking.phone}</dd>
                        </div>
                        <div>
                          <dt className="text-dark-outline font-label text-[12px]">Email</dt>
                          <dd className="text-dark-on-surface break-all">{booking.email}</dd>
                        </div>
                        <div>
                          <dt className="text-dark-outline font-label text-[12px]">Country &amp; City</dt>
                          <dd className="text-dark-on-surface">
                            {booking.country}, {booking.city}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-dark-outline font-label text-[12px]">Student Age</dt>
                          <dd className="text-dark-on-surface">{booking.studentAge}</dd>
                        </div>
                        <div>
                          <dt className="text-dark-outline font-label text-[12px]">Course</dt>
                          <dd className="text-gold-on-dark font-semibold">{booking.course}</dd>
                        </div>
                        <div>
                          <dt className="text-dark-outline font-label text-[12px]">Platform</dt>
                          <dd className="text-dark-on-surface">{booking.platform}</dd>
                        </div>
                        <div className="sm:col-span-2">
                          <dt className="text-dark-outline font-label text-[12px]">Preferred Time &amp; Timezone</dt>
                          <dd className="text-dark-on-surface">
                            {booking.preferredTime}
                            {booking.timezone && booking.timezone !== booking.preferredTime
                              ? ` (${booking.timezone})`
                              : ''}
                          </dd>
                        </div>
                      </dl>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-label text-label-sm text-dark-outline mr-1">
                          Status:
                        </span>
                        {BOOKING_STATUS_OPTIONS.map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            disabled={updatingBookingId === booking.id || booking.status === option.value}
                            onClick={() => void handleBookingStatusChange(booking, option.value)}
                            className={`btn-interactive min-h-[36px] px-3.5 py-1.5 rounded-DEFAULT font-label text-label-sm cursor-pointer disabled:opacity-60 ${
                              booking.status === option.value
                                ? 'bg-gold-on-dark text-on-gold-dark'
                                : 'border border-dark-outline-variant bg-dark-surface text-dark-on-surface hover:bg-dark-surface-muted'
                            }`}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'users' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-headline text-headline-md text-dark-on-surface">
                Registered Accounts ({filteredUsers.length})
              </h2>
              {users.length > 0 && (
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by name, email, role..."
                  aria-label="Search registered users"
                  className="min-h-[40px] px-3.5 py-1.5 rounded-DEFAULT bg-dark-surface-card border border-dark-outline-variant text-body-sm text-dark-on-surface placeholder:text-dark-outline focus:outline-none focus:border-dark-primary"
                />
              )}
            </div>

            {filteredUsers.length === 0 ? (
              <div className="bg-dark-surface-card border border-dark-outline-variant rounded-md p-8 text-center">
                <p className="text-body-md text-dark-outline">
                  {users.length === 0
                    ? 'No student or administrator profiles found yet.'
                    : 'No matching users found.'}
                </p>
              </div>
            ) : (
              <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-muted dark:bg-dark-surface-muted border-b border-light-outline-variant dark:border-dark-outline-variant">
                    <tr>
                      <th className="px-5 py-3.5 font-label text-label-sm text-light-primary dark:text-dark-primary">
                        Name
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-sm text-light-primary dark:text-dark-primary">
                        Email
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-sm text-light-primary dark:text-dark-primary">
                        Role
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-sm text-light-primary dark:text-dark-primary">
                        Status
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-sm text-light-primary dark:text-dark-primary text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {filteredUsers.map((u) => (
                      <tr key={u.uid}>
                        <td className="px-5 py-3.5 text-body-md font-semibold text-light-on-surface-card dark:text-dark-on-surface-card">
                          {u.name}
                        </td>
                        <td className="px-5 py-3.5 text-body-sm text-light-outline dark:text-dark-outline">
                          {u.email}
                        </td>
                        <td className="px-5 py-3.5 text-body-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                          {u.role === 'admin' ? 'Administrator' : 'Student'}
                        </td>
                        <td className="px-5 py-3.5 text-body-sm">
                          <span
                            className={
                              u.disabled
                                ? 'text-light-error dark:text-dark-error font-semibold'
                                : 'text-light-primary dark:text-gold-on-dark font-semibold'
                            }
                          >
                            {u.disabled ? 'Disabled' : 'Active'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            disabled={u.uid === user?.uid || togglingUid === u.uid}
                            onClick={() => void handleToggleUserDisabled(u)}
                            className="btn-interactive min-h-[38px] px-3.5 py-1.5 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted disabled:opacity-40 cursor-pointer"
                          >
                            {togglingUid === u.uid ? 'Updating...' : u.disabled ? 'Enable' : 'Disable'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="flex flex-col gap-3">
            {reports.length === 0 ? (
              <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-8 text-center">
                <p className="text-body-md text-light-outline dark:text-dark-outline">
                  No Quran text error reports have been submitted.
                </p>
              </div>
            ) : (
              reports.map((report) => (
                <article
                  key={report.id}
                  className="card-interactive bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 text-body-sm font-label text-gold-on-light dark:text-gold-on-dark">
                      <span>
                        Surah {report.surahNumber}, Ayah {report.ayahNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{report.status === 'open' ? 'Open' : 'Reviewed'}</span>
                    </div>
                    <p className="text-body-md text-light-on-surface-card dark:text-dark-on-surface-card">
                      {report.description}
                    </p>
                    {report.reporterEmail && (
                      <p className="text-body-sm text-light-outline dark:text-dark-outline">
                        Reported by: {report.reporterEmail}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleReportStatus(report)}
                    className="btn-interactive min-h-[40px] px-4 py-2 rounded-DEFAULT border border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted shrink-0 cursor-pointer"
                  >
                    {report.status === 'open' ? 'Mark Reviewed' : 'Reopen'}
                  </button>
                </article>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}
