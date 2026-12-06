import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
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
  AdminFcmToken,
  BookCategory,
  BookFileType,
  BookLanguage,
  LibraryBook,
  QuranErrorReport,
  ReadingProgress,
  TrialBooking,
  TrialBookingStatus,
  UserBookmark,
  UserProfile,
} from '../types/models';
import { sanitizeFileName } from './libraryUtils';

export { sanitizeFileName };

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

// --- Free Trial Bookings (AI Chatbot & Admin Notifications) ---
export interface CreateTrialBookingInput {
  name: string;
  phone: string;
  email: string;
  country: string;
  city: string;
  studentAge: string;
  course: string;
  platform: string;
  preferredTime: string;
  timezone: string;
  honeypot?: string;
}

export async function createTrialBooking(
  input: CreateTrialBookingInput
): Promise<{ id: string }> {
  const cleanedPhone = input.phone.replace(/[\s\-().]/g, '').trim();
  if (!/^[+]?[0-9]{7,18}$/.test(cleanedPhone)) {
    throw new Error('Invalid phone or WhatsApp number format.');
  }
  const cleanedEmail = input.email.trim().slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanedEmail)) {
    throw new Error('Invalid email address format.');
  }

  const payload = {
    name: input.name.trim().slice(0, 120),
    phone: cleanedPhone,
    email: cleanedEmail,
    country: input.country.trim().slice(0, 100),
    city: input.city.trim().slice(0, 100),
    studentAge: input.studentAge.trim().slice(0, 40),
    course: input.course.trim().slice(0, 80),
    platform: input.platform.trim().slice(0, 60),
    preferredTime: input.preferredTime.trim().slice(0, 80),
    timezone: input.timezone.trim().slice(0, 80),
    status: 'new' as const,
    createdAt: serverTimestamp(),
  };

  if (
    payload.name.length < 2 ||
    payload.country.length < 2 ||
    payload.city.length < 1 ||
    payload.studentAge.length < 1 ||
    payload.course.length < 2 ||
    payload.platform.length < 2 ||
    payload.preferredTime.length < 1 ||
    payload.timezone.length < 1
  ) {
    throw new Error('Please provide all required booking details.');
  }

  const path = 'trialBookings';
  let bookingId = '';
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const docRef = await addDoc(collection(db, path), payload);
      bookingId = docRef.id;
      break;
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      const isTransient =
        msg.includes('unavailable') ||
        msg.includes('network') ||
        msg.includes('timeout') ||
        msg.includes('aborted') ||
        msg.includes('offline');
      if (!isTransient || attempt === maxAttempts) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 900));
    }
  }

  // Best-effort notification trigger for full-stack Node host (safe no-op on static GitHub Pages)
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    const configuredNotifyUrl = (import.meta.env.VITE_NOTIFY_BOOKING_URL as string | undefined)?.trim();
    const notifyUrl =
      configuredNotifyUrl ||
      (window.location.hostname.endsWith('github.io') ? '' : '/api/assistant/notify-booking');
    if (notifyUrl) {
      void fetch(notifyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          bookingId,
          honeypot: input.honeypot || '',
        }),
      }).catch(() => undefined);
    }
  }

  return { id: bookingId };
}

export function subscribeTrialBookingsAdmin(
  onData: (bookings: TrialBooking[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'trialBookings';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<TrialBooking, 'id'>),
      }));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) {
          onError(wrapped instanceof Error ? wrapped : new Error('Failed to load trial bookings.'));
        }
      }
    }
  );
}

export async function updateTrialBookingStatusAdmin(
  bookingId: string,
  status: TrialBookingStatus
): Promise<void> {
  const path = `trialBookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'trialBookings', bookingId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Admin FCM Push Notification Tokens (strictly Admin-only) ---
export async function upsertAdminFcmToken(input: {
  tokenId: string;
  uid: string;
  adminName: string;
  email: string;
  token: string;
  deviceLabel: string;
}): Promise<void> {
  const safeTokenId = input.tokenId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeTokenId) {
    throw new Error('Invalid device token ID.');
  }

  const path = `adminFcmTokens/${safeTokenId}`;
  const docRef = doc(db, 'adminFcmTokens', safeTokenId);
  const cleanAdminName = input.adminName.trim().slice(0, 120) || 'Academy Admin';
  const cleanEmail = input.email.trim().slice(0, 200);
  const cleanToken = input.token.trim().slice(0, 4096);
  const cleanDevice = input.deviceLabel.trim().slice(0, 160) || 'Mobile Browser';

  try {
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      await setDoc(docRef, {
        uid: input.uid,
        adminName: cleanAdminName,
        email: cleanEmail,
        token: cleanToken,
        deviceLabel: cleanDevice,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existingData = existingSnap.data() as Partial<AdminFcmToken> | undefined;
    if (existingData?.uid === input.uid && existingData?.email === cleanEmail) {
      await updateDoc(docRef, {
        token: cleanToken,
        adminName: cleanAdminName,
        deviceLabel: cleanDevice,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await deleteDoc(docRef);
    await setDoc(docRef, {
      uid: input.uid,
      adminName: cleanAdminName,
      email: cleanEmail,
      token: cleanToken,
      deviceLabel: cleanDevice,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteAdminFcmToken(tokenId: string): Promise<void> {
  const safeTokenId = tokenId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeTokenId) return;
  const path = `adminFcmTokens/${safeTokenId}`;
  try {
    await deleteDoc(doc(db, 'adminFcmTokens', safeTokenId));
  } catch {
    // Best-effort cleanup on sign-out
  }
}

