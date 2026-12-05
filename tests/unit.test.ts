import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRouteUrl,
  KNOWN_ROUTES,
  normalizePathname,
  splitBaseAndRoute,
} from '../src/lib/router';
import {
  ALLOWED_TAJWEED_TAGS,
  getTajweedClassInfo,
  TAJWEED_CLASS_MAP,
  TAJWEED_LEGEND,
} from '../src/components/TajweedText';
import {
  buildWhatsAppBookingUrl,
  buildWhatsAppMessage,
  normalizeBookingDetails,
  validateBookingForm,
} from '../src/lib/booking';
import { filterBooks, sanitizeFileName } from '../src/lib/libraryUtils';
import { combineVersesWithUrdu, dedupeAndSortJuzs } from '../src/lib/quranApi';
import {
  APK_RELATIVE_PATH,
  isAndroidUserAgent,
  isIOSUserAgent,
  isMobileUserAgent,
  shouldShowInstallBanner,
} from '../src/hooks/usePWAInstall';
import { BOOK_CATEGORIES, BOOK_LANGUAGES, LibraryBook } from '../src/types/models';
import { EMAIL_ADDRESS, PHONE_DISPLAY_INTL, WHATSAPP_URL } from '../src/data/academyData';

describe('Unit: Router path & GitHub Pages subpath resolution', () => {
  it('normalizes trailing slashes and /index.html suffixes', () => {
    assert.equal(normalizePathname('/'), '/');
    assert.equal(normalizePathname('/quran/'), '/quran');
    assert.equal(normalizePathname('/index.html'), '/');
    assert.equal(normalizePathname('/ayesha-quran-academy/index.html'), '/ayesha-quran-academy');
    assert.equal(normalizePathname('/ayesha-quran-academy///'), '/ayesha-quran-academy');
  });

  it('splits root and known routes at domain root', () => {
    assert.deepEqual(splitBaseAndRoute('/'), { basePath: '', route: '/' });
    for (const route of KNOWN_ROUTES) {
      assert.deepEqual(splitBaseAndRoute(route), { basePath: '', route });
      assert.deepEqual(splitBaseAndRoute(`${route}/`), { basePath: '', route });
    }
  });

  it('extracts basePath accurately on GitHub Pages repository subpaths', () => {
    assert.deepEqual(splitBaseAndRoute('/ayesha-quran-academy/'), {
      basePath: '/ayesha-quran-academy',
      route: '/',
    });
    assert.deepEqual(splitBaseAndRoute('/ayesha-quran-academy/quran'), {
      basePath: '/ayesha-quran-academy',
      route: '/quran',
    });
    assert.deepEqual(splitBaseAndRoute('/ayesha-quran-academy/admin-login/'), {
      basePath: '/ayesha-quran-academy',
      route: '/admin-login',
    });
  });

  it('respects fixedBasePath during history popstate navigation', () => {
    assert.deepEqual(splitBaseAndRoute('/my-repo', '/my-repo'), {
      basePath: '/my-repo',
      route: '/',
    });
    assert.deepEqual(splitBaseAndRoute('/my-repo/library', '/my-repo'), {
      basePath: '/my-repo',
      route: '/library',
    });
  });

  it('builds consistent URLs with optional basePath, search, and hash', () => {
    assert.equal(buildRouteUrl('', '/'), '/');
    assert.equal(buildRouteUrl('/repo', '/'), '/repo/');
    assert.equal(buildRouteUrl('/repo', '/quran', '?surah=1', '#ayah-1'), '/repo/quran?surah=1#ayah-1');
  });
});

describe('Unit: Tajweed markup mapping & safety whitelist', () => {
  it('maps every verified Quran.com tajweed class to a non-empty .tj-* class and label', () => {
    const keys = Object.keys(TAJWEED_CLASS_MAP);
    assert.ok(keys.length >= 18);
    for (const key of keys) {
      const mapped = getTajweedClassInfo(key);
      assert.ok(mapped, `Missing mapping for ${key}`);
      assert.ok(mapped.className.startsWith('tj-'));
      assert.ok(mapped.title.length > 0);
    }
  });

  it('restricts rendered HTML elements to tajweed and span tags only', () => {
    assert.equal(ALLOWED_TAJWEED_TAGS.has('tajweed'), true);
    assert.equal(ALLOWED_TAJWEED_TAGS.has('span'), true);
    assert.equal(ALLOWED_TAJWEED_TAGS.has('script'), false);
    assert.equal(ALLOWED_TAJWEED_TAGS.has('img'), false);
    assert.equal(ALLOWED_TAJWEED_TAGS.has('iframe'), false);
    assert.ok(TAJWEED_LEGEND.length >= 7);
  });
});

describe('Unit: Trial booking form validation & WhatsApp builder', () => {
  it('flags blank or whitespace-only required fields', () => {
    const errors = validateBookingForm({
      studentName: '   ',
      studentAge: '9',
      country: '',
      course: 'Noorani Qaida',
      platform: 'Zoom',
      preferredTime: '',
    });
    assert.equal(errors.studentName, true);
    assert.equal(errors.country, true);
  });

  it('passes validation when studentName and country are filled', () => {
    const errors = validateBookingForm({
      studentName: 'Amina',
      studentAge: '',
      country: 'UK',
      course: 'Tajweed',
      platform: 'WhatsApp video',
      preferredTime: '6 PM UK',
    });
    assert.deepEqual(errors, {});
  });

  it('normalizes fields and formats WhatsApp booking message & URL cleanly', () => {
    const normalized = normalizeBookingDetails({
      studentName: '  Zayd  ',
      studentAge: ' 10 ',
      country: ' USA ',
      course: 'Hifz',
      platform: 'Zoom',
      preferredTime: '  ',
    });
    assert.equal(normalized.studentName, 'Zayd');
    assert.equal(normalized.preferredTime, '');

    const msg = buildWhatsAppMessage(normalized);
    assert.match(msg, /Student name: Zayd/);
    assert.match(msg, /Age: 10/);
    assert.match(msg, /Country: USA/);
    assert.doesNotMatch(msg, /Preferred time:/);

    const url = buildWhatsAppBookingUrl(normalized);
    assert.ok(url.startsWith(`${WHATSAPP_URL}?text=`));
    assert.ok(decodeURIComponent(url).includes('Student name: Zayd'));
    assert.equal(buildWhatsAppBookingUrl(null), WHATSAPP_URL);
  });
});

describe('Unit: Library utilities & schema constants', () => {
  it('sanitizes unsafe filenames and enforces 80-character limit', () => {
    assert.equal(sanitizeFileName('../../etc/passwd'), '.._.._etc_passwd');
    assert.equal(sanitizeFileName('Noorani Qaida (Urdu)!.pdf'), 'Noorani_Qaida__Urdu__.pdf');
    assert.equal(sanitizeFileName('a'.repeat(120)).length, 80);
  });

  it('filters library books by category, language, and search term', () => {
    const sampleBooks: LibraryBook[] = [
      {
        id: '1',
        title: 'Noorani Qaida Colour Coded',
        author: 'Molvi Noor Muhammad',
        category: 'Tajweed',
        language: 'Arabic',
        fileType: 'pdf',
        fileUrl: 'https://example.com/1.pdf',
        storagePath: 'books/1.pdf',
        coverUrl: '',
        coverStoragePath: '',
        description: 'Beginner Arabic alphabet primer',
        fileSizeBytes: 1024,
        uploadedBy: 'admin1',
      },
      {
        id: '2',
        title: 'Tafseer Ibn Kathir Vol 1',
        author: 'Hafiz Ibn Kathir',
        category: 'Tafseer',
        language: 'Urdu',
        fileType: 'pdf',
        fileUrl: 'https://example.com/2.pdf',
        storagePath: 'books/2.pdf',
        coverUrl: '',
        coverStoragePath: '',
        description: 'Detailed Quran exegesis in Urdu',
        fileSizeBytes: 2048,
        uploadedBy: 'admin1',
      },
    ];

    assert.equal(filterBooks(sampleBooks, '', 'All', 'All').length, 2);
    assert.equal(filterBooks(sampleBooks, '', 'Tajweed', 'All').length, 1);
    assert.equal(filterBooks(sampleBooks, '', 'All', 'Urdu').length, 1);
    assert.equal(filterBooks(sampleBooks, 'ibn kathir', 'All', 'All').length, 1);
    assert.equal(filterBooks(sampleBooks, 'alphabet', 'Tajweed', 'Arabic').length, 1);
    assert.equal(filterBooks(sampleBooks, 'nonexistent', 'All', 'All').length, 0);
  });

  it('preserves required categories, languages, and academy contact constants', () => {
    assert.deepEqual([...BOOK_CATEGORIES], [
      'Quran',
      'Tafseer',
      'Hadith',
      'Tajweed',
      'Fiqh',
      "Children's Books",
      'Other',
    ]);
    assert.deepEqual([...BOOK_LANGUAGES], ['Urdu', 'Arabic', 'English']);
    assert.equal(PHONE_DISPLAY_INTL, '+92 333 4674334');
    assert.equal(EMAIL_ADDRESS, 'khalilfarah3@gmail.com');
  });
});

describe('Unit: Quran API data transformers', () => {
  it('deduplicates repeated juz entries and sorts ascending 1..N', () => {
    const deduped = dedupeAndSortJuzs([
      { juz_number: 30, verse_mapping: { '78': '1-40' }, verses_count: 564 },
      { juz_number: 1, verse_mapping: { '1': '1-7' }, verses_count: 148 },
      { juz_number: 30, verse_mapping: { '78': '1-40' }, verses_count: 564 },
      { juz_number: 2, verse_mapping: { '2': '142-252' }, verses_count: 111 },
    ]);
    assert.deepEqual(
      deduped.map((j) => j.juz_number),
      [1, 2, 30]
    );
  });

  it('zips Arabic tajweed verses with optional Urdu translations', () => {
    const withUrdu = combineVersesWithUrdu(
      [{ id: 1, verse_key: '1:1', text_uthmani_tajweed: 'بِسْمِ ٱللَّهِ' }],
      [{ resource_id: 234, text: 'شروع اللہ کے نام سے' }]
    );
    assert.equal(withUrdu[0].urdu_translation, 'شروع اللہ کے نام سے');

    const withoutUrdu = combineVersesWithUrdu(
      [{ id: 1, verse_key: '1:1', text_uthmani_tajweed: 'بِسْمِ ٱللَّهِ' }],
      null
    );
    assert.equal(withoutUrdu[0].urdu_translation, undefined);
  });
});

describe('Unit: Mobile Install Banner visibility & device detection', () => {
  it('identifies Android, iOS, and mobile user agents accurately', () => {
    assert.equal(isAndroidUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8)'), true);
    assert.equal(isIOSUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)'), true);
    assert.equal(isMobileUserAgent('Mozilla/5.0 (Linux; Android 14; Mobile)'), true);
    assert.equal(isMobileUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), false);
    assert.equal(APK_RELATIVE_PATH, '/downloads/ayesha-quran-academy.apk');
  });

  it('shows banner ONLY on mobile when neither installed nor dismissed', () => {
    assert.equal(
      shouldShowInstallBanner({ isMobile: true, isInstalled: false, isDismissed: false }),
      true
    );
    assert.equal(
      shouldShowInstallBanner({ isMobile: false, isInstalled: false, isDismissed: false }),
      false
    );
    assert.equal(
      shouldShowInstallBanner({ isMobile: true, isInstalled: true, isDismissed: false }),
      false
    );
    assert.equal(
      shouldShowInstallBanner({ isMobile: true, isInstalled: false, isDismissed: true }),
      false
    );
  });
});
