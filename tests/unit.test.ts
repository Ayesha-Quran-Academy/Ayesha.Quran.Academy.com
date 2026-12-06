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
import { formatTrialBookingSummary } from '../src/lib/adminNotifications';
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
import {
  BOOKING_CONFIRMED_REPLY,
  detectVisitorLanguage,
  extractCountryAndCity,
  extractTimeAndTimezone,
  INITIAL_BOOKING_DRAFT,
  isValidBookingEmail,
  isValidBookingPhone,
  processFallbackTurn,
} from '../src/lib/trialBookingChat';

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

describe('Unit: AI Chatbot validation, language detection & 8-step guided booking', () => {
  it('validates phone numbers (digits + optional +) and email format strictly', () => {
    assert.equal(isValidBookingPhone('+923334674334'), true);
    assert.equal(isValidBookingPhone('44 7700 900077'), true);
    assert.equal(isValidBookingPhone('abc123456'), false);
    assert.equal(isValidBookingPhone('123'), false);

    assert.equal(isValidBookingEmail('parent@example.com'), true);
    assert.equal(isValidBookingEmail('invalid-email'), false);
    assert.equal(isValidBookingEmail('a@b'), false);
  });

  it('detects English, Urdu script, and Roman Urdu correctly', () => {
    assert.equal(detectVisitorLanguage('Hello, I want to book a trial'), 'en');
    assert.equal(detectVisitorLanguage('السلام علیکم مجھے کلاس لینی ہے'), 'ur');
    assert.equal(detectVisitorLanguage('Assalam o alaikum, mera naam Ali hai'), 'roman_ur');
  });

  it('parses country/city and time/timezone pairs cleanly', () => {
    assert.deepEqual(extractCountryAndCity('UK, London'), { country: 'UK', city: 'London' });
    assert.deepEqual(extractTimeAndTimezone('5:00 PM UK time'), {
      preferredTime: '5:00 PM',
      timezone: 'UK time',
    });
  });

  it('collects all 8 steps, rejects bad phone/email, asks confirmation, and confirms only on yes', () => {
    let state = processFallbackTurn({
      text: 'I want to book a free trial',
      draft: { ...INITIAL_BOOKING_DRAFT },
      awaitingConfirmation: false,
      inBookingFlow: false,
    });
    assert.equal(state.inBookingFlow, true);
    assert.match(state.reply, /full name/i);

    // 1. Name
    state = processFallbackTurn({
      text: 'Fatima Khan',
      draft: state.draft,
      awaitingConfirmation: state.readyToConfirm,
      inBookingFlow: state.inBookingFlow,
    });
    assert.equal(state.draft.name, 'Fatima Khan');
    assert.match(state.reply, /phone/i);

    // 2. Invalid phone rejected politely
    state = processFallbackTurn({
      text: 'call me soon',
      draft: state.draft,
      awaitingConfirmation: state.readyToConfirm,
      inBookingFlow: state.inBookingFlow,
    });
    assert.equal(state.draft.phone, '');
    assert.match(state.reply, /digits only/i);

    // 2b. Valid phone
    state = processFallbackTurn({
      text: '+447700900077',
      draft: state.draft,
      awaitingConfirmation: state.readyToConfirm,
      inBookingFlow: state.inBookingFlow,
    });
    assert.equal(state.draft.phone, '+447700900077');

    // 3. Invalid email rejected
    state = processFallbackTurn({
      text: 'notanemail',
      draft: state.draft,
      awaitingConfirmation: state.readyToConfirm,
      inBookingFlow: state.inBookingFlow,
    });
    assert.equal(state.draft.email, '');

    // 3b. Valid email
    state = processFallbackTurn({
      text: 'fatima@example.co.uk',
      draft: state.draft,
      awaitingConfirmation: state.readyToConfirm,
      inBookingFlow: state.inBookingFlow,
    });
    assert.equal(state.draft.email, 'fatima@example.co.uk');

    // 4. Country & city
    state = processFallbackTurn({
      text: 'UK, Birmingham',
      draft: state.draft,
      awaitingConfirmation: state.readyToConfirm,
      inBookingFlow: state.inBookingFlow,
    });
    assert.equal(state.draft.country, 'UK');
    assert.equal(state.draft.city, 'Birmingham');

    // 5. Student age
    state = processFallbackTurn({
      text: '8 years',
      draft: state.draft,
      awaitingConfirmation: state.readyToConfirm,
      inBookingFlow: state.inBookingFlow,
    });
    assert.equal(state.draft.studentAge, '8 years');

    // 6. Course
    state = processFallbackTurn({
      text: 'Tajweed',
      draft: state.draft,
      awaitingConfirmation: state.readyToConfirm,
      inBookingFlow: state.inBookingFlow,
    });
    assert.equal(state.draft.course, 'Tajweed');

    // 7. Platform
    state = processFallbackTurn({
      text: 'Zoom',
      draft: state.draft,
      awaitingConfirmation: state.readyToConfirm,
      inBookingFlow: state.inBookingFlow,
    });
    assert.equal(state.draft.platform, 'Zoom');

    // 8. Preferred time & timezone -> summary + confirmation question
    state = processFallbackTurn({
      text: '6:00 PM GMT',
      draft: state.draft,
      awaitingConfirmation: state.readyToConfirm,
      inBookingFlow: state.inBookingFlow,
    });
    assert.equal(state.readyToConfirm, true);
    assert.equal(state.shouldSubmit, false);
    assert.match(state.reply, /Shall I confirm this booking\?/);

    // Final confirmation
    const finalTurn = processFallbackTurn({
      text: 'Yes',
      draft: state.draft,
      awaitingConfirmation: state.readyToConfirm,
      inBookingFlow: state.inBookingFlow,
    });
    assert.equal(finalTurn.shouldSubmit, true);
    assert.equal(finalTurn.reply, BOOKING_CONFIRMED_REPLY);
  });

  it('offers WhatsApp instead of inventing tuition pricing and blocks honeypot spam', () => {
    const feeTurn = processFallbackTurn({
      text: 'What is the monthly fee?',
      draft: { ...INITIAL_BOOKING_DRAFT },
      awaitingConfirmation: false,
      inBookingFlow: false,
    });
    assert.equal(feeTurn.offerWhatsApp, true);
    assert.equal(feeTurn.shouldSubmit, false);

    const spamTurn = processFallbackTurn({
      text: 'Buy links',
      draft: { ...INITIAL_BOOKING_DRAFT },
      awaitingConfirmation: false,
      inBookingFlow: false,
      honeypot: 'http://spam.example',
    });
    assert.equal(spamTurn.shouldSubmit, false);
  });
});

describe('Unit: Admin Booking Push Notification formatting & form contact validation', () => {
  it('requires valid phone and email when requireContactInfo is enabled', () => {
    const invalid = validateBookingForm(
      {
        studentName: 'Hamza',
        studentAge: '10',
        phone: 'abc',
        email: 'bad-email',
        country: 'UK',
        course: 'Tajweed',
        platform: 'Zoom',
        preferredTime: '6 PM',
      },
      { requireContactInfo: true }
    );
    assert.equal(invalid.phone, true);
    assert.equal(invalid.email, true);

    const valid = validateBookingForm(
      {
        studentName: 'Hamza',
        studentAge: '10',
        phone: '+44 7700 900077',
        email: 'hamza@example.com',
        country: 'UK',
        city: 'London',
        course: 'Tajweed',
        platform: 'Zoom',
        preferredTime: '6 PM GMT',
      },
      { requireContactInfo: true }
    );
    assert.deepEqual(valid, {});
  });

  it('formats push notification title and body with name, country, phone, and preferred time', () => {
    const summary = formatTrialBookingSummary({
      name: 'Ayesha Ali',
      country: 'Canada',
      phone: '+14165550199',
      preferredTime: '5:00 PM',
      timezone: 'EST',
    });
    assert.equal(summary.title, '🎉 New Free Trial Booking!');
    assert.match(summary.body, /Ayesha Ali/);
    assert.match(summary.body, /Canada/);
    assert.match(summary.body, /\+14165550199/);
    assert.match(summary.body, /5:00 PM \(EST\)/);
  });
});


