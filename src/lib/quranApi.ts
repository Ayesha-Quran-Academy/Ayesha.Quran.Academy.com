export interface QuranChapter {
  id: number;
  name_simple: string;
  name_arabic: string;
  verses_count: number;
  revelation_place: string;
  translated_name: {
    name: string;
  };
}

export interface QuranJuz {
  juz_number: number;
  verse_mapping: Record<string, string>;
  verses_count: number;
}

export interface QuranVerse {
  id: number;
  verse_key: string;
  text_uthmani_tajweed: string;
  urdu_translation?: string;
}

const API_BASE = 'https://api.quran.com/api/v4';
const URDU_TRANSLATION_ID = 234; // Maulana Fateh Muhammad Jalandhry

const chaptersCache: { data: QuranChapter[] | null } = { data: null };
const juzsCache: { data: QuranJuz[] | null } = { data: null };
const versesCache = new Map<string, QuranVerse[]>();

export function clearQuranApiCache(): void {
  chaptersCache.data = null;
  juzsCache.data = null;
  versesCache.clear();
}

export function dedupeAndSortJuzs(juzs: QuranJuz[]): QuranJuz[] {
  const map = new Map<number, QuranJuz>();
  for (const item of juzs) {
    if (!map.has(item.juz_number)) {
      map.set(item.juz_number, item);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.juz_number - b.juz_number);
}

export function combineVersesWithUrdu(
  verses: Array<{ id: number; verse_key: string; text_uthmani_tajweed: string }>,
  translations?: Array<{ resource_id: number; text: string }> | null
): QuranVerse[] {
  return verses.map((v, idx) => ({
    id: v.id,
    verse_key: v.verse_key,
    text_uthmani_tajweed: v.text_uthmani_tajweed,
    urdu_translation: translations?.[idx]?.text,
  }));
}

export async function fetchChapters(): Promise<QuranChapter[]> {
  if (chaptersCache.data) return chaptersCache.data;
  const res = await fetch(`${API_BASE}/chapters`);
  if (!res.ok) {
    throw new Error('Failed to load Surah list from Quran.com API.');
  }
  const json = (await res.json()) as { chapters: QuranChapter[] };
  chaptersCache.data = json.chapters;
  return json.chapters;
}

export async function fetchJuzs(): Promise<QuranJuz[]> {
  if (juzsCache.data) return juzsCache.data;
  const res = await fetch(`${API_BASE}/juzs`);
  if (!res.ok) {
    throw new Error('Failed to load Para (Juz) list from Quran.com API.');
  }
  const json = (await res.json()) as { juzs: QuranJuz[] };
  const deduped = dedupeAndSortJuzs(json.juzs);
  juzsCache.data = deduped;
  return deduped;
}

export async function fetchVersesWithTajweed(
  mode: 'surah' | 'juz',
  number: number,
  includeUrdu: boolean
): Promise<QuranVerse[]> {
  const cacheKey = `${mode}:${number}:ur=${includeUrdu ? '1' : '0'}`;
  const cached = versesCache.get(cacheKey);
  if (cached) return cached;

  const queryParam =
    mode === 'surah' ? `chapter_number=${number}` : `juz_number=${number}`;

  const tajweedFetch = fetch(
    `${API_BASE}/quran/verses/uthmani_tajweed?${queryParam}`
  ).then(async (res) => {
    if (!res.ok) throw new Error('Failed to load Quran Tajweed verses.');
    return (await res.json()) as {
      verses: Array<{ id: number; verse_key: string; text_uthmani_tajweed: string }>;
    };
  });

  const urduFetch = includeUrdu
    ? fetch(`${API_BASE}/quran/translations/${URDU_TRANSLATION_ID}?${queryParam}`).then(
        async (res) => {
          if (!res.ok) throw new Error('Failed to load Urdu translation.');
          return (await res.json()) as {
            translations: Array<{ resource_id: number; text: string }>;
          };
        }
      )
    : Promise.resolve(null);

  const [tajweedJson, urduJson] = await Promise.all([tajweedFetch, urduFetch]);

  const combined = combineVersesWithUrdu(tajweedJson.verses, urduJson?.translations);

  versesCache.set(cacheKey, combined);
  return combined;
}
