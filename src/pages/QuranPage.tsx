import { FormEvent, useEffect, useMemo, useState } from 'react';
import { TAJWEED_LEGEND, TajweedText } from '../components/TajweedText';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchUserBookmarks,
  fetchUserProgress,
  removeBookmark,
  saveQuranProgress,
  submitQuranReport,
  upsertBookmark,
} from '../lib/firestoreService';
import {
  fetchChapters,
  fetchJuzs,
  fetchVersesWithTajweed,
  QuranChapter,
  QuranJuz,
  QuranVerse,
} from '../lib/quranApi';
import { useRouter } from '../lib/router';
import { ReadingProgress, UserBookmark } from '../types/models';

export function QuranPage() {
  const { user, authReady } = useAuth();
  const { search } = useRouter();

  const [chapters, setChapters] = useState<QuranChapter[]>([]);
  const [juzs, setJuzs] = useState<QuranJuz[]>([]);
  const [selectorMode, setSelectorMode] = useState<'surah' | 'juz'>('surah');
  const [selectedSurah, setSelectedSurah] = useState<number>(1);
  const [selectedJuz, setSelectedJuz] = useState<number>(1);
  const [verses, setVerses] = useState<QuranVerse[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingVerses, setLoadingVerses] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [fontSize, setFontSize] = useState<number>(32);
  const [showUrdu, setShowUrdu] = useState<boolean>(true);
  const [showLegend, setShowLegend] = useState<boolean>(true);
  const [classMode, setClassMode] = useState<boolean>(false);

  const [bookmarks, setBookmarks] = useState<UserBookmark[]>([]);
  const [quranProgress, setQuranProgress] = useState<ReadingProgress | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Error Report Modal State
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSurah, setReportSurah] = useState<number>(1);
  const [reportAyah, setReportAyah] = useState<number>(1);
  const [reportDesc, setReportDesc] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  // Parse query params (?surah=...&ayah=... or ?juz=...)
  const targetAyahParam = useMemo(() => {
    const params = new URLSearchParams(search);
    const a = parseInt(params.get('ayah') || '', 10);
    return !Number.isNaN(a) && a >= 1 ? a : null;
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const s = parseInt(params.get('surah') || '', 10);
    const j = parseInt(params.get('juz') || '', 10);
    if (!Number.isNaN(j) && j >= 1 && j <= 30) {
      setSelectorMode('juz');
      setSelectedJuz(j);
    } else if (!Number.isNaN(s) && s >= 1 && s <= 114) {
      setSelectorMode('surah');
      setSelectedSurah(s);
    }
  }, [search]);

  // Load 114 surahs and 30 juzs
  useEffect(() => {
    let active = true;
    setLoadingMeta(true);
    Promise.all([fetchChapters(), fetchJuzs()])
      .then(([ch, jz]) => {
        if (!active) return;
        setChapters(ch);
        setJuzs(jz);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load Surah and Para index from Quran.com API.'
          );
        }
      })
      .finally(() => {
        if (active) setLoadingMeta(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load verses when selection or Urdu toggle changes
  useEffect(() => {
    let active = true;
    setLoadingVerses(true);
    setError(null);
    const number = selectorMode === 'surah' ? selectedSurah : selectedJuz;
    fetchVersesWithTajweed(selectorMode, number, showUrdu)
      .then((list) => {
        if (!active) return;
        setVerses(list);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load Quran verses. Please check your connection.'
          );
        }
      })
      .finally(() => {
        if (active) setLoadingVerses(false);
      });
    return () => {
      active = false;
    };
  }, [selectorMode, selectedSurah, selectedJuz, showUrdu]);

  // Auto-scroll to deep-linked ayah when verses finish loading
  useEffect(() => {
    if (loadingVerses || !targetAyahParam || selectorMode !== 'surah') return;
    const el = document.getElementById(`ayah-${selectedSurah}-${targetAyahParam}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [loadingVerses, targetAyahParam, selectorMode, selectedSurah, verses.length]);

  // Load user's bookmarks and Continue Reading progress
  useEffect(() => {
    if (!authReady || !user) {
      setBookmarks([]);
      setQuranProgress(null);
      return;
    }
    Promise.all([fetchUserBookmarks(user.uid), fetchUserProgress(user.uid)])
      .then(([bm, prog]) => {
        setBookmarks(bm.filter((b) => b.type === 'ayah'));
        setQuranProgress(prog.find((p) => p.id === 'quran') || null);
      })
      .catch(() => {
        // Non-blocking
      });
  }, [authReady, user]);

  const currentChapter = useMemo(
    () => chapters.find((c) => c.id === selectedSurah),
    [chapters, selectedSurah]
  );

  const bookmarkedKeys = useMemo(() => {
    const set = new Set<string>();
    for (const b of bookmarks) {
      if (b.surahNumber && b.ayahNumber) {
        set.add(`${b.surahNumber}:${b.ayahNumber}`);
      }
    }
    return set;
  }, [bookmarks]);

  const handleToggleBookmark = async (verse: QuranVerse) => {
    if (!user) {
      setStatusNotice('Sign in to bookmark any ayah and save your reading position.');
      window.setTimeout(() => setStatusNotice(null), 3500);
      return;
    }
    const [surahStr, ayahStr] = verse.verse_key.split(':');
    const surahNum = parseInt(surahStr, 10);
    const ayahNum = parseInt(ayahStr, 10);
    const bmId = `ayah_${surahNum}_${ayahNum}`;
    const chapterObj = chapters.find((c) => c.id === surahNum);

    try {
      if (bookmarkedKeys.has(verse.verse_key)) {
        await removeBookmark(user.uid, bmId);
        setBookmarks((prev) => prev.filter((b) => b.id !== bmId));
        setStatusNotice(`Removed bookmark for Surah ${surahNum}, Ayah ${ayahNum}.`);
      } else {
        const plainText = verse.text_uthmani_tajweed.replace(/<[^>]+>/g, '').slice(0, 180);
        await upsertBookmark(user.uid, bmId, {
          type: 'ayah',
          title: `Surah ${chapterObj?.name_simple || surahNum} (${surahNum}:${ayahNum})`,
          subtitle: plainText,
          surahNumber: surahNum,
          ayahNumber: ayahNum,
          juzNumber: selectorMode === 'juz' ? selectedJuz : undefined,
        });
        const updated = await fetchUserBookmarks(user.uid);
        setBookmarks(updated.filter((b) => b.type === 'ayah'));
        setStatusNotice(`Bookmarked Surah ${chapterObj?.name_simple || surahNum}, Ayah ${ayahNum}.`);
      }
    } catch {
      setStatusNotice('Could not update bookmark right now. Please try again.');
    }
    window.setTimeout(() => setStatusNotice(null), 3000);
  };

  const handleSaveProgress = async (verse: QuranVerse) => {
    if (!user) {
      setStatusNotice('Sign in to save your Continue Reading position.');
      window.setTimeout(() => setStatusNotice(null), 3000);
      return;
    }
    const [surahStr, ayahStr] = verse.verse_key.split(':');
    const surahNum = parseInt(surahStr, 10);
    const ayahNum = parseInt(ayahStr, 10);
    const chapterObj = chapters.find((c) => c.id === surahNum);

    try {
      await saveQuranProgress(user.uid, {
        surahNumber: surahNum,
        surahName: chapterObj?.name_simple || `Surah ${surahNum}`,
        ayahNumber: ayahNum,
        juzNumber: selectorMode === 'juz' ? selectedJuz : undefined,
      });
      setQuranProgress({
        id: 'quran',
        userId: user.uid,
        type: 'quran',
        surahNumber: surahNum,
        surahName: chapterObj?.name_simple || `Surah ${surahNum}`,
        ayahNumber: ayahNum,
        juzNumber: selectorMode === 'juz' ? selectedJuz : undefined,
      });
      setStatusNotice(
        `Saved Continue Reading at Surah ${chapterObj?.name_simple || surahNum}, Ayah ${ayahNum}.`
      );
    } catch {
      setStatusNotice('Could not save your reading position. Please try again.');
    }
    window.setTimeout(() => setStatusNotice(null), 3000);
  };

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (reportDesc.trim().length < 5) {
      setReportFeedback('Please describe the issue in at least 5 characters.');
      return;
    }
    setReportSubmitting(true);
    setReportFeedback(null);
    try {
      await submitQuranReport({
        surahNumber: reportSurah,
        ayahNumber: reportAyah,
        description: reportDesc,
        reporterEmail: user?.email || '',
        userId: user?.uid || null,
      });
      setReportFeedback('JazakAllah Khair. Your report has been saved for administrator review.');
      setReportDesc('');
      window.setTimeout(() => {
        setReportOpen(false);
        setReportFeedback(null);
      }, 2200);
    } catch {
      setReportFeedback('Could not submit report right now. Please try again.');
    } finally {
      setReportSubmitting(false);
    }
  };

  return (
    <section
      className={
        classMode
          ? 'fixed inset-0 z-[60] overflow-y-auto bg-light-surface dark:bg-dark-surface p-4 lg:p-8'
          : 'py-8 lg:py-12 bg-light-surface dark:bg-dark-surface min-h-[80vh]'
      }
    >
      <div className="max-w-[1100px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-6">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Quran with Colour Tajweed
            </h1>
            {!classMode && (
              <p className="text-body-md text-light-outline dark:text-dark-outline">
                All 30 Paras (Juz) and 114 Surahs in verified Uthmani script with colour-coded
                Tajweed rules.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setClassMode((prev) => !prev)}
              className={`btn-interactive inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-DEFAULT font-label text-label-sm cursor-pointer ${
                classMode
                  ? 'bg-gold-on-dark text-on-gold-dark'
                  : 'bg-brand-dark-green text-light-on-primary border border-gold-on-dark/30'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {classMode ? 'fullscreen_exit' : 'cast_for_education'}
              </span>
              <span>{classMode ? 'Exit Class Mode' : 'Class Mode'}</span>
            </button>

            {!classMode && (
              <button
                type="button"
                onClick={() => {
                  setReportSurah(selectedSurah);
                  setReportAyah(1);
                  setReportOpen(true);
                }}
                className="btn-interactive inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card font-label text-label-sm hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  flag
                </span>
                <span>Report an error</span>
              </button>
            )}
          </div>
        </div>

        {/* Continue Reading Banner */}
        {!classMode && user && quranProgress && quranProgress.surahNumber && (
          <div className="bg-brand-dark-green text-light-on-primary rounded-lg p-4 lg:p-5 flex flex-wrap items-center justify-between gap-4 border border-gold-on-dark/30">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-gold-on-dark">
                Continue Reading
              </span>
              <p className="font-headline text-headline-sm">
                Surah {quranProgress.surahName} · Ayah {quranProgress.ayahNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectorMode('surah');
                setSelectedSurah(quranProgress.surahNumber || 1);
              }}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark font-label text-label-sm cursor-pointer"
            >
              <span>Resume Surah</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        )}

        {/* Controls Bar: Surah/Para Selector + Font Size + Urdu Toggle + Legend Toggle */}
        <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-4 lg:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Mode Toggle: Surah vs Para */}
              <div className="flex items-center gap-1 p-1 bg-light-surface dark:bg-dark-surface rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant">
                <button
                  type="button"
                  onClick={() => setSelectorMode('surah')}
                  className={`min-h-[38px] px-3.5 rounded-sm font-label text-label-sm cursor-pointer ${
                    selectorMode === 'surah'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface dark:text-dark-on-surface'
                  }`}
                >
                  Surah (114)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectorMode('juz')}
                  className={`min-h-[38px] px-3.5 rounded-sm font-label text-label-sm cursor-pointer ${
                    selectorMode === 'juz'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface dark:text-dark-on-surface'
                  }`}
                >
                  Para / Juz (30)
                </button>
              </div>

              {selectorMode === 'surah' ? (
                <select
                  aria-label="Select Surah"
                  disabled={loadingMeta}
                  value={selectedSurah}
                  onChange={(e) => setSelectedSurah(Number(e.target.value))}
                  className="min-h-[44px] px-3.5 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {chapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id}. {c.name_simple} ({c.name_arabic})
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  aria-label="Select Para (Juz)"
                  disabled={loadingMeta}
                  value={selectedJuz}
                  onChange={(e) => setSelectedJuz(Number(e.target.value))}
                  className="min-h-[44px] px-3.5 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {(juzs.length > 0
                    ? juzs
                    : Array.from({ length: 30 }, (_, i) => ({
                        juz_number: i + 1,
                        verses_count: 0,
                      }))
                  ).map((j) => (
                    <option key={j.juz_number} value={j.juz_number}>
                      Para (Juz) {j.juz_number}
                      {j.verses_count ? ` · ${j.verses_count} ayahs` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Font Size Adjuster */}
              <div className="flex items-center gap-1.5">
                <span className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                  Size
                </span>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.max(22, s - 3))}
                  aria-label="Decrease Arabic font size"
                  className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    remove
                  </span>
                </button>
                <span className="font-label text-label-sm tabular-nums w-10 text-center">
                  {fontSize}
                </span>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.min(52, s + 3))}
                  aria-label="Increase Arabic font size"
                  className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    add
                  </span>
                </button>
              </div>

              {/* Urdu Translation Toggle */}
              <button
                type="button"
                onClick={() => setShowUrdu((prev) => !prev)}
                aria-pressed={showUrdu}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-DEFAULT border font-label text-label-sm cursor-pointer ${
                  showUrdu
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-card dark:text-dark-on-surface-card'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  translate
                </span>
                <span>Urdu Translation</span>
              </button>

              {/* Tajweed Legend Toggle */}
              <button
                type="button"
                onClick={() => setShowLegend((prev) => !prev)}
                aria-pressed={showLegend}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-card dark:text-dark-on-surface-card font-label text-label-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  palette
                </span>
                <span>{showLegend ? 'Hide Tajweed Key' : 'Tajweed Key'}</span>
              </button>
            </div>
          </div>

          {/* Colour Tajweed Legend */}
          {showLegend && (
            <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap gap-x-6 gap-y-2">
              {TAJWEED_LEGEND.map((item) => (
                <div key={item.label} className="flex items-center gap-2 text-body-sm">
                  <span
                    className="w-3.5 h-3.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.swatch }}
                    aria-hidden="true"
                  />
                  <span className={`font-semibold ${item.colorClass}`}>{item.label}:</span>
                  <span className="text-light-outline dark:text-dark-outline">{item.detail}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {statusNotice && (
          <div
            role="status"
            className="px-4 py-3 rounded-DEFAULT bg-brand-dark-green text-gold-on-dark border border-gold-on-dark/30 text-body-sm"
          >
            {statusNotice}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-DEFAULT bg-light-error/10 dark:bg-dark-error/15 border border-light-error/30 text-light-error dark:text-dark-error text-body-sm"
          >
            {error}
          </div>
        )}

        {/* Mushaf Header Banner */}
        <div className="bg-brand-dark-green text-light-on-primary rounded-lg p-6 text-center flex flex-col items-center gap-2 border border-gold-on-dark/30">
          {selectorMode === 'surah' && currentChapter ? (
            <>
              <p dir="rtl" lang="ar" className="font-quran text-3xl text-gold-on-dark">
                {currentChapter.name_arabic}
              </p>
              <h2 className="font-headline text-headline-md">
                {currentChapter.id}. Surah {currentChapter.name_simple} —{' '}
                {currentChapter.translated_name.name}
              </h2>
              <p className="text-body-sm text-light-on-primary/80">
                {currentChapter.revelation_place} · {currentChapter.verses_count} Ayahs
              </p>
            </>
          ) : (
            <h2 className="font-headline text-headline-md text-gold-on-dark">
              Para (Juz) {selectedJuz}
            </h2>
          )}
          {!(selectorMode === 'surah' && (selectedSurah === 1 || selectedSurah === 9)) && (
            <p dir="rtl" lang="ar" className="font-quran text-2xl text-gold-on-dark pt-2">
              بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
            </p>
          )}
        </div>

        {/* Verses List */}
        {loadingVerses ? (
          <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-10 text-center">
            <p className="text-body-lg text-light-outline dark:text-dark-outline">
              Loading Quran text from verified Quran.com API...
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {verses.map((verse) => {
              const isBookmarked = bookmarkedKeys.has(verse.verse_key);
              const isCurrentProgress =
                quranProgress &&
                `${quranProgress.surahNumber}:${quranProgress.ayahNumber}` === verse.verse_key;

              return (
                <article
                  key={verse.id}
                  id={`ayah-${verse.verse_key.replace(':', '-')}`}
                  className="card-interactive bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 lg:p-7 flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 pb-3">
                    <span className="font-label text-label-sm text-gold-on-light dark:text-gold-on-dark tabular-nums">
                      Ayah {verse.verse_key}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveProgress(verse)}
                        title="Save as Continue Reading position"
                        className={`btn-interactive inline-flex items-center gap-1 min-h-[36px] px-3 py-1 rounded-DEFAULT text-label-sm font-label border cursor-pointer ${
                          isCurrentProgress
                            ? 'bg-light-primary text-light-on-primary border-light-primary'
                            : 'border-light-outline-variant dark:border-dark-outline-variant text-light-outline dark:text-dark-outline hover:text-light-primary dark:hover:text-gold-on-dark'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          history_edu
                        </span>
                        <span className="hidden sm:inline">
                          {isCurrentProgress ? 'Current Position' : 'Set Reading Mark'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleToggleBookmark(verse)}
                        aria-label={`Bookmark ayah ${verse.verse_key}`}
                        className={`btn-interactive inline-flex items-center gap-1 min-h-[36px] px-3 py-1 rounded-DEFAULT text-label-sm font-label border cursor-pointer ${
                          isBookmarked
                            ? 'bg-gold-on-dark text-on-gold-dark border-gold-on-dark'
                            : 'border-light-outline-variant dark:border-dark-outline-variant text-light-outline dark:text-dark-outline hover:text-light-primary dark:hover:text-gold-on-dark'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          {isBookmarked ? 'bookmark' : 'bookmark_border'}
                        </span>
                        <span className="hidden sm:inline">
                          {isBookmarked ? 'Saved' : 'Bookmark'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Verified Mushaf Arabic Text with Colour Tajweed */}
                  <p
                    dir="rtl"
                    lang="ar"
                    style={{ fontSize: `${fontSize}px`, lineHeight: 2.2 }}
                    className="font-quran text-right text-dark-on-surface-card"
                  >
                    <TajweedText markup={verse.text_uthmani_tajweed} />
                  </p>

                  {/* Optional Urdu Translation */}
                  {showUrdu && verse.urdu_translation && (
                    <p
                      dir="rtl"
                      lang="ur"
                      className="font-urdu text-right text-[20px] leading-[2.4] py-1 text-dark-on-surface-card/95 pt-3 border-t border-dark-outline-variant/60"
                    >
                      {verse.urdu_translation}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Source Credit & License Attribution */}
        <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1 text-body-sm text-light-outline dark:text-dark-outline">
            <p className="font-semibold text-light-on-surface-card dark:text-dark-on-surface-card">
              Verified Source &amp; Attribution
            </p>
            <p>
              Arabic Uthmani script with colour Tajweed markup is retrieved verbatim from the{' '}
              <a
                href="https://quran.com"
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-light-primary dark:text-gold-on-dark"
              >
                Quran.com API v4 (Quran Foundation)
              </a>{' '}
              under the Quran Foundation Developer Terms of Service (non-exclusive, free educational
              use, unmodified script). Urdu translation: Maulana Fateh Muhammad Jalandhry (Quran.com
              Resource #234).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setReportSurah(selectedSurah);
              setReportAyah(1);
              setReportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-card dark:text-dark-on-surface-card font-label text-label-sm shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              flag
            </span>
            <span>Report an error</span>
          </button>
        </div>
      </div>

      {/* Report Error Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center p-4"
        >
          <div className="modal-pop-in max-w-md w-full bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2
                id="report-modal-title"
                className="font-headline text-headline-sm text-light-on-surface-card dark:text-dark-on-surface-card"
              >
                Report a Script or Display Issue
              </h2>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close modal"
                className="btn-interactive min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-DEFAULT text-dark-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {reportFeedback && (
              <div
                role="status"
                className="px-3.5 py-2.5 rounded-DEFAULT bg-light-surface-muted dark:bg-dark-surface-muted text-body-sm text-dark-on-surface"
              >
                {reportFeedback}
              </div>
            )}

            <form onSubmit={handleReportSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Surah (1–114)</span>
                  <input
                    type="number"
                    min={1}
                    max={114}
                    required
                    value={reportSurah}
                    onChange={(e) => setReportSurah(Number(e.target.value))}
                    className="min-h-[42px] px-3 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-dark-on-surface focus:outline-none focus:border-dark-primary"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Ayah</span>
                  <input
                    type="number"
                    min={1}
                    max={286}
                    required
                    value={reportAyah}
                    onChange={(e) => setReportAyah(Number(e.target.value))}
                    className="min-h-[42px] px-3 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-dark-on-surface focus:outline-none focus:border-dark-primary"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Describe the issue *</span>
                <textarea
                  rows={3}
                  required
                  value={reportDesc}
                  onChange={(e) => setReportDesc(e.target.value)}
                  placeholder="Describe the Tajweed highlight, translation, or display issue..."
                  className="px-3 py-2 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-outline focus:outline-none focus:border-dark-primary"
                />
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="btn-interactive min-h-[42px] px-4 py-2 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-dark-on-surface cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reportSubmitting}
                  className="btn-interactive min-h-[42px] px-5 py-2 rounded-DEFAULT bg-light-primary border border-gold-on-dark/35 text-light-on-primary font-label text-label-sm disabled:opacity-60 cursor-pointer"
                >
                  {reportSubmitting ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
