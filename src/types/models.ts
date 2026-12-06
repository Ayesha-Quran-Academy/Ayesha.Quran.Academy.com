import { Timestamp } from 'firebase/firestore';

export const BOOK_CATEGORIES = [
  'Quran',
  'Tafseer',
  'Hadith',
  'Tajweed',
  'Fiqh',
  "Children's Books",
  'Other',
] as const;

export type BookCategory = (typeof BOOK_CATEGORIES)[number];

export const BOOK_LANGUAGES = ['Urdu', 'Arabic', 'English'] as const;
export type BookLanguage = (typeof BOOK_LANGUAGES)[number];

export type BookFileType = 'pdf' | 'image';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  disabled: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  category: BookCategory;
  language: BookLanguage;
  fileType: BookFileType;
  fileUrl: string;
  storagePath: string;
  coverUrl: string;
  coverStoragePath: string;
  description: string;
  fileSizeBytes: number;
  uploadedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserBookmark {
  id: string;
  userId: string;
  type: 'ayah' | 'book';
  title: string;
  subtitle: string;
  surahNumber?: number;
  ayahNumber?: number;
  juzNumber?: number;
  bookId?: string;
  bookPage?: number;
  createdAt?: Timestamp;
}

export interface ReadingProgress {
  id: string;
  userId: string;
  type: 'quran' | 'book';
  surahNumber?: number;
  surahName?: string;
  ayahNumber?: number;
  juzNumber?: number;
  bookId?: string;
  bookTitle?: string;
  currentPage?: number;
  totalPages?: number;
  updatedAt?: Timestamp;
}

export interface QuranErrorReport {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  description: string;
  reporterEmail: string;
  userId: string;
  status: 'open' | 'reviewed';
  createdAt?: Timestamp;
}

export type TrialBookingStatus =
  | 'new'
  | 'contacted'
  | 'trial_started'
  | 'completed'
  | 'booked'
  | 'closed';

export interface TrialBooking {
  id: string;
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
  status: TrialBookingStatus;
  createdAt?: Timestamp;
}

export interface AdminFcmToken {
  id: string;
  uid: string;
  adminName: string;
  email: string;
  token: string;
  deviceLabel: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
