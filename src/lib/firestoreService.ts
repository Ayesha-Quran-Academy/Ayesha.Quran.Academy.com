import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from 'firebase/storage';
import {
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { storage } from './firebaseStorage';
import {
  BookCategory,
  BookFileType,
  BookLanguage,
  LibraryBook,
  QuranErrorReport,
  ReadingProgress,
  UserBookmark,
  UserProfile,
} from '../types/models';

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
}

// --- Public Books Catalog ---
export async function fetchBooks(): Promise<LibraryBook[]> {
  const path = 'books';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<LibraryBook, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export interface BookUploadInput {
  title: string;
  author: string;
  category: BookCategory;
  language: BookLanguage;
  description: string;
}

export async function createBookWithUpload(
  file: File,
  coverFile: File | null,
  input: BookUploadInput,
  adminUid: string
): Promise<LibraryBook> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const fileType: BookFileType = isPdf ? 'pdf' : 'image';

  const timestamp = Date.now();
  const storagePath = `books/${timestamp}_${sanitizeFileName(file.name)}`;
  const fileRef = ref(storage, storagePath);
  await uploadBytes(fileRef, file, {
    contentType: file.type || (isPdf ? 'application/pdf' : 'image/jpeg'),
  });
  const fileUrl = await getDownloadURL(fileRef);

  let coverUrl = '';
  let coverStoragePath = '';
  if (coverFile) {
    coverStoragePath = `covers/${timestamp}_${sanitizeFileName(coverFile.name)}`;
    const coverRef = ref(storage, coverStoragePath);
    await uploadBytes(coverRef, coverFile, {
      contentType: coverFile.type || 'image/jpeg',
    });
    coverUrl = await getDownloadURL(coverRef);
  } else if (fileType === 'image') {
    coverUrl = fileUrl;
  }

  const payload = {
    title: input.title.trim().slice(0, 180),
    author: input.author.trim().slice(0, 120),
    category: input.category,
    language: input.language,
    fileType,
    fileUrl,
    storagePath,
    coverUrl,
    coverStoragePath,
    description: input.description.trim().slice(0, 1000),
    fileSizeBytes: file.size,
    uploadedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = 'books';
  try {
    const docRef = await addDoc(collection(db, path), payload);
    return {
      id: docRef.id,
      ...payload,
      createdAt: undefined,
      updatedAt: undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateBookMetadata(
  book: LibraryBook,
  input: BookUploadInput,
  newFile: File | null,
  newCoverFile: File | null
): Promise<void> {
  let fileUrl = book.fileUrl;
  let storagePath = book.storagePath;
  let fileType = book.fileType;
  let fileSizeBytes = book.fileSizeBytes;
  let coverUrl = book.coverUrl;
  let coverStoragePath = book.coverStoragePath;

  const timestamp = Date.now();

  if (newFile) {
    const isPdf =
      newFile.type === 'application/pdf' || newFile.name.toLowerCase().endsWith('.pdf');
    fileType = isPdf ? 'pdf' : 'image';
    storagePath = `books/${timestamp}_${sanitizeFileName(newFile.name)}`;
    const fileRef = ref(storage, storagePath);
    await uploadBytes(fileRef, newFile, {
      contentType: newFile.type || (isPdf ? 'application/pdf' : 'image/jpeg'),
    });
    fileUrl = await getDownloadURL(fileRef);
    fileSizeBytes = newFile.size;
  }

  if (newCoverFile) {
    coverStoragePath = `covers/${timestamp}_${sanitizeFileName(newCoverFile.name)}`;
    const coverRef = ref(storage, coverStoragePath);
    await uploadBytes(coverRef, newCoverFile, {
      contentType: newCoverFile.type || 'image/jpeg',
    });
    coverUrl = await getDownloadURL(coverRef);
  }

  const path = `books/${book.id}`;
  try {
    await updateDoc(doc(db, 'books', book.id), {
      title: input.title.trim().slice(0, 180),
      author: input.author.trim().slice(0, 120),
      category: input.category,
      language: input.language,
      fileType,
      fileUrl,
      storagePath,
      coverUrl,
      coverStoragePath,
      description: input.description.trim().slice(0, 1000),
      fileSizeBytes,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteBookAndFiles(book: LibraryBook): Promise<void> {
  const path = `books/${book.id}`;
  try {
    await deleteDoc(doc(db, 'books', book.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }

  if (book.storagePath) {
    try {
      await deleteObject(ref(storage, book.storagePath));
    } catch {
      // Ignore missing object cleanup errors
    }
  }
  if (book.coverStoragePath) {
    try {
      await deleteObject(ref(storage, book.coverStoragePath));
    } catch {
      // Ignore missing cover cleanup errors
    }
  }
}

// --- Admin Users & Stats ---
export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function toggleUserDisabledAdmin(
  targetUid: string,
  disabled: boolean
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      disabled,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchAdminCounts(): Promise<{
  totalUsers: number;
  totalBooks: number;
}> {
  try {
    const [usersAgg, booksAgg] = await Promise.all([
      getCountFromServer(collection(db, 'users')),
      getCountFromServer(collection(db, 'books')),
    ]);
    return {
      totalUsers: usersAgg.data().count,
      totalBooks: booksAgg.data().count,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users|books');
  }
}

// --- Bookmarks (per user) ---
export async function fetchUserBookmarks(uid: string): Promise<UserBookmark[]> {
  const path = `users/${uid}/bookmarks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'bookmarks'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<UserBookmark, 'id'>),
    }));
    return list.sort((a, b) => {
      const ta = a.createdAt?.toMillis() ?? 0;
      const tb = b.createdAt?.toMillis() ?? 0;
      return tb - ta;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertBookmark(
  uid: string,
  bookmarkId: string,
  payload: Omit<UserBookmark, 'id' | 'userId' | 'createdAt'>
): Promise<void> {
  const path = `users/${uid}/bookmarks/${bookmarkId}`;
  try {
    const cleanPayload: Record<string, unknown> = {
      userId: uid,
      type: payload.type,
      title: payload.title.slice(0, 200),
      subtitle: payload.subtitle.slice(0, 400),
      createdAt: serverTimestamp(),
    };
    if (typeof payload.surahNumber === 'number') {
      cleanPayload.surahNumber = payload.surahNumber;
    }
    if (typeof payload.ayahNumber === 'number') {
      cleanPayload.ayahNumber = payload.ayahNumber;
    }
    if (typeof payload.juzNumber === 'number') {
      cleanPayload.juzNumber = payload.juzNumber;
    }
    if (typeof payload.bookId === 'string') {
      cleanPayload.bookId = payload.bookId.slice(0, 128);
    }
    if (typeof payload.bookPage === 'number') {
      cleanPayload.bookPage = payload.bookPage;
    }
    await setDoc(doc(db, 'users', uid, 'bookmarks', bookmarkId), cleanPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeBookmark(uid: string, bookmarkId: string): Promise<void> {
  const path = `users/${uid}/bookmarks/${bookmarkId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bookmarks', bookmarkId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Continue Reading Progress (per user) ---
export async function fetchUserProgress(uid: string): Promise<ReadingProgress[]> {
  const path = `users/${uid}/progress`;
  try {
    const q = query(
      collection(db, 'users', uid, 'progress'),
      where('userId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ReadingProgress, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveQuranProgress(
  uid: string,
  data: {
    surahNumber: number;
    surahName: string;
    ayahNumber: number;
    juzNumber?: number;
  }
): Promise<void> {
  const path = `users/${uid}/progress/quran`;
  try {
    const payload: Record<string, unknown> = {
      userId: uid,
      type: 'quran',
      surahNumber: data.surahNumber,
      surahName: data.surahName.slice(0, 120),
      ayahNumber: data.ayahNumber,
      updatedAt: serverTimestamp(),
    };
    if (typeof data.juzNumber === 'number') {
      payload.juzNumber = data.juzNumber;
    }
    await setDoc(doc(db, 'users', uid, 'progress', 'quran'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveBookProgress(
  uid: string,
  data: {
    bookId: string;
    bookTitle: string;
    currentPage: number;
    totalPages: number;
  }
): Promise<void> {
  const safeBookId = data.bookId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
  const perBookId = `book_${safeBookId}`;
  const payload = {
    userId: uid,
    type: 'book' as const,
    bookId: data.bookId.slice(0, 128),
    bookTitle: data.bookTitle.slice(0, 180),
    currentPage: Math.max(1, data.currentPage),
    totalPages: Math.max(1, data.totalPages),
    updatedAt: serverTimestamp(),
  };

  try {
    await Promise.all([
      setDoc(doc(db, 'users', uid, 'progress', 'lastBook'), payload),
      setDoc(doc(db, 'users', uid, 'progress', perBookId), payload),
    ]);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/progress/lastBook`);
  }
}

// --- Quran Error Reports ---
export async function submitQuranReport(input: {
  surahNumber: number;
  ayahNumber: number;
  description: string;
  reporterEmail: string;
  userId: string | null;
}): Promise<void> {
  const path = 'quranReports';
  try {
    await addDoc(collection(db, path), {
      surahNumber: input.surahNumber,
      ayahNumber: input.ayahNumber,
      description: input.description.trim().slice(0, 1000),
      reporterEmail: input.reporterEmail.trim().slice(0, 200),
      userId: input.userId || 'anonymous',
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchQuranReportsAdmin(): Promise<QuranErrorReport[]> {
  const path = 'quranReports';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<QuranErrorReport, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateReportStatusAdmin(
  reportId: string,
  status: 'open' | 'reviewed'
): Promise<void> {
  const path = `quranReports/${reportId}`;
  try {
    await updateDoc(doc(db, 'quranReports', reportId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
