import { FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  createBookWithUpload,
  deleteBookAndFiles,
  fetchAdminCounts,
  fetchAllUsersAdmin,
  fetchBooks,
  fetchQuranReportsAdmin,
  toggleUserDisabledAdmin,
  updateBookMetadata,
  updateReportStatusAdmin,
} from '../lib/firestoreService';
import { useRouter } from '../lib/router';
import {
  BOOK_CATEGORIES,
  BOOK_LANGUAGES,
  BookCategory,
  BookLanguage,
  LibraryBook,
  QuranErrorReport,
  UserProfile,
} from '../types/models';

type AdminTab = 'books' | 'users' | 'reports';

export function AdminPage() {
  const { user, isAdmin, authReady } = useAuth();
  const { navigate } = useRouter();

  const [activeTab, setActiveTab] = useState<AdminTab>('books');
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<QuranErrorReport[]>([]);
  const [stats, setStats] = useState({ totalUsers: 0, totalBooks: 0, totalUploads: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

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

  // Redirect non-admins to home
  useEffect(() => {
    if (authReady && !isAdmin) {
      navigate('/');
    }
  }, [authReady, isAdmin, navigate]);

  const loadAdminData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [bookList, userList, reportList, counts] = await Promise.all([
        fetchBooks(),
        fetchAllUsersAdmin(),
        fetchQuranReportsAdmin(),
        fetchAdminCounts(),
      ]);
      setBooks(bookList);
      setUsers(userList);
      setReports(reportList);
      const coverUploads = bookList.filter((b) => Boolean(b.coverStoragePath)).length;
      setStats({
        totalUsers: Math.max(counts.totalUsers, userList.length),
        totalBooks: Math.max(counts.totalBooks, bookList.length),
        totalUploads: bookList.length + coverUploads,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load admin data. Check your Firestore permissions.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAdminData();
    }
  }, [authReady, isAdmin]);

  const resetForm = () => {
    setEditingBook(null);
    setTitle('');
    setAuthor('');
    setCategory('Quran');
    setLanguage('Urdu');
    setDescription('');
    setMainFile(null);
    setCoverFile(null);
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
    setStatusMessage(null);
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

    setUploading(true);
    try {
      if (editingBook) {
        await updateBookMetadata(
          editingBook,
          { title, author, category, language, description },
          mainFile,
          coverFile
        );
        setStatusMessage(`Updated "${title.trim()}" successfully.`);
      } else if (mainFile) {
        await createBookWithUpload(
          mainFile,
          coverFile,
          { title, author, category, language, description },
          user.uid
        );
        setStatusMessage(`Uploaded "${title.trim()}" to the library.`);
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
    try {
      await deleteBookAndFiles(book);
      setStatusMessage(`Deleted "${book.title}".`);
      if (editingBook?.id === book.id) resetForm();
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete book.');
    }
  };

  const handleToggleUserDisabled = async (targetUser: UserProfile) => {
    if (targetUser.uid === user?.uid) {
      setError('You cannot disable your own active administrator account.');
      return;
    }
    setError(null);
    setStatusMessage(null);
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
    }
  };

  const handleReportStatus = async (report: QuranErrorReport) => {
    const nextStatus = report.status === 'open' ? 'reviewed' : 'open';
    try {
      await updateReportStatusAdmin(report.id, nextStatus);
      setReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, status: nextStatus } : r))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update report status.');
    }
  };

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
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Admin Dashboard
            </h1>
            <p className="text-body-md text-light-outline dark:text-dark-outline">
              Manage uploaded PDF books, Quran files, images, student accounts, and script reports.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/library')}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-DEFAULT border border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                auto_stories
              </span>
              <span>View Public Library</span>
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-6">
          <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 flex items-center gap-4">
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

          <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 flex items-center gap-4">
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

          <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 flex items-center gap-4">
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
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-DEFAULT self-start">
          <button
            type="button"
            onClick={() => setActiveTab('books')}
            className={`min-h-[40px] px-4 py-2 rounded-sm font-label text-label-sm transition-colors cursor-pointer ${
              activeTab === 'books'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
            }`}
          >
            Books &amp; Uploads ({books.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`min-h-[40px] px-4 py-2 rounded-sm font-label text-label-sm transition-colors cursor-pointer ${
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
            className={`min-h-[40px] px-4 py-2 rounded-sm font-label text-label-sm transition-colors cursor-pointer ${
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
                    className="font-label text-label-sm text-light-primary dark:text-gold-on-dark hover:underline cursor-pointer"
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
                    className="min-h-[44px] px-4 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface"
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
                    className="min-h-[44px] px-4 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface"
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
                      className="min-h-[44px] px-3 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface"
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
                      className="min-h-[44px] px-3 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface"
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
                    className="px-4 py-2.5 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    PDF Book or Image File {editingBook ? '(optional when editing)' : '*'}
                  </span>
                  <input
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
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                    className="text-body-sm text-light-on-surface dark:text-dark-on-surface file:mr-3 file:py-2 file:px-4 file:rounded-DEFAULT file:border-0 file:bg-light-surface-muted dark:file:bg-dark-surface-muted file:text-light-primary dark:file:text-gold-on-dark file:font-label file:cursor-pointer"
                  />
                </label>

                <button
                  type="submit"
                  disabled={uploading}
                  className="mt-2 inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-DEFAULT bg-light-primary border border-gold-on-dark/35 text-light-on-primary font-label text-label-lg hover:bg-brand-dark-green disabled:opacity-60 transition-colors duration-state-change cursor-pointer"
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
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Library Catalog ({books.length})
              </h2>

              {loading ? (
                <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-6">
                  <p className="text-body-md text-light-outline dark:text-dark-outline">
                    Loading uploaded resources...
                  </p>
                </div>
              ) : books.length === 0 ? (
                <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-8 text-center">
                  <p className="text-body-md text-light-outline dark:text-dark-outline">
                    No books or images uploaded yet. Use the upload form to add your first PDF or
                    study material.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {books.map((book) => (
                    <article
                      key={book.id}
                      className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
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

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditStart(book)}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-card dark:text-dark-on-surface-card font-label text-label-sm hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteBook(book)}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-DEFAULT text-light-error dark:text-dark-error hover:bg-light-error/10 dark:hover:bg-dark-error/15 font-label text-label-sm cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'users' && (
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
                {users.map((u) => (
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
                        disabled={u.uid === user?.uid}
                        onClick={() => void handleToggleUserDisabled(u)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted disabled:opacity-40 cursor-pointer"
                      >
                        {u.disabled ? 'Enable' : 'Disable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
                  className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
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
                    className="min-h-[40px] px-4 py-2 rounded-DEFAULT border border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted shrink-0 cursor-pointer"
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
