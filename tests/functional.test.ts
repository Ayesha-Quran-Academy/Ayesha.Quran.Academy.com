import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  clearQuranApiCache,
  fetchChapters,
  fetchJuzs,
  fetchVersesWithTajweed,
} from '../src/lib/quranApi';
import { AcademyLogo, LOGO_JPEG_ASSET, LOGO_WEBP_ASSET } from '../src/components/AcademyMedia';
import { AboutSection } from '../src/components/AboutSection';
import { ContactSection } from '../src/components/ContactSection';
import { Footer } from '../src/components/Footer';
import { Navbar } from '../src/components/Navbar';
import { TopBar } from '../src/components/TopBar';
import { AuthProvider } from '../src/contexts/AuthContext';
import { RouterProvider } from '../src/lib/router';

const rootDir = process.cwd();

describe('Functional: Quran API fetchers with caching & error handling', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearQuranApiCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearQuranApiCache();
  });

  it('fetches chapters and returns cached results on repeat calls', async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          chapters: [
            {
              id: 1,
              name_simple: 'Al-Fatihah',
              name_arabic: 'الفاتحة',
              verses_count: 7,
              revelation_place: 'makkah',
              translated_name: { name: 'The Opener' },
            },
          ],
        }),
        { status: 200 }
      );
    }) as typeof fetch;

    const first = await fetchChapters();
    const second = await fetchChapters();
    assert.equal(calls, 1);
    assert.equal(first.length, 1);
    assert.equal(second[0].name_simple, 'Al-Fatihah');
  });

  it('fetches Juz list cleanly and deduplicates repeated Juz entries', async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          juzs: [
            { juz_number: 2, verse_mapping: {}, verses_count: 111 },
            { juz_number: 1, verse_mapping: {}, verses_count: 148 },
            { juz_number: 1, verse_mapping: {}, verses_count: 148 },
          ],
        }),
        { status: 200 }
      )) as typeof fetch;

    const juzs = await fetchJuzs();
    assert.deepEqual(
      juzs.map((j) => j.juz_number),
      [1, 2]
    );
  });

  it('fetches Tajweed verses and optional Urdu translation in parallel', async () => {
    const requestedUrls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes('uthmani_tajweed')) {
        return new Response(
          JSON.stringify({
            verses: [
              { id: 1, verse_key: '1:1', text_uthmani_tajweed: '<tajweed class="ghunnah">م</tajweed>' },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          translations: [{ resource_id: 234, text: 'شروع اللہ کے نام سے' }],
        }),
        { status: 200 }
      );
    }) as typeof fetch;

    const versesWithUrdu = await fetchVersesWithTajweed('surah', 1, true);
    assert.equal(requestedUrls.length, 2);
    assert.ok(requestedUrls[0].includes('chapter_number=1'));
    assert.ok(requestedUrls[1].includes('translations/234'));
    assert.equal(versesWithUrdu[0].urdu_translation, 'شروع اللہ کے نام سے');

    const versesNoUrdu = await fetchVersesWithTajweed('juz', 30, false);
    assert.equal(requestedUrls.length, 3);
    assert.ok(requestedUrls[2].includes('juz_number=30'));
    assert.equal(versesNoUrdu[0].urdu_translation, undefined);
  });

  it('throws clear error message when API returns non-200 status', async () => {
    globalThis.fetch = (async () => new Response('Unavailable', { status: 503 })) as typeof fetch;
    await assert.rejects(() => fetchChapters(), /Failed to load Surah list/);
  });
});

describe('Functional: Compressed Logo & Static Assets', () => {
  it('stores optimized compressed logo assets well under slow-network size budgets', () => {
    const webpPath = path.join(rootDir, 'public', LOGO_WEBP_ASSET);
    const jpegPath = path.join(rootDir, 'public', LOGO_JPEG_ASSET);

    assert.equal(fs.existsSync(webpPath), true, 'logo.webp must exist');
    assert.equal(fs.existsSync(jpegPath), true, 'compressed jpg logo must exist');

    const webpSize = fs.statSync(webpPath).size;
    const jpegSize = fs.statSync(jpegPath).size;

    assert.ok(webpSize > 500 && webpSize < 15 * 1024, `Expected logo.webp < 15KB, got ${webpSize}`);
    assert.ok(jpegSize > 2000 && jpegSize < 65 * 1024, `Expected compressed jpg < 65KB, got ${jpegSize}`);
  });

  it('renders AcademyLogo with compressed WebP picture source, shrink-0, and fallback jpg', () => {
    const html = renderToStaticMarkup(React.createElement(AcademyLogo, { variant: 'header' }));
    assert.ok(html.includes('<picture'));
    assert.ok(html.includes(LOGO_WEBP_ASSET));
    assert.ok(html.includes(LOGO_JPEG_ASSET));
    assert.ok(html.includes('shrink-0'));
    assert.ok(html.includes('object-cover'));
    assert.ok(html.includes('alt="Ayesha Quran Academy logo"'));
  });

  it('resolves logo and laptop mockup paths cleanly under a GitHub Pages subpath', () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window: unknown }).window = {
      location: {
        pathname: '/ayesha-quran-academy/quran',
        search: '',
        hash: '',
        origin: 'https://user.github.io',
      },
      history: { replaceState() {}, pushState() {} },
      addEventListener() {},
      removeEventListener() {},
    };

    try {
      const html = renderToStaticMarkup(
        React.createElement(
          RouterProvider,
          null,
          React.createElement(
            React.Fragment,
            null,
            React.createElement(AcademyLogo, { variant: 'header' }),
            React.createElement(AboutSection, null),
            React.createElement(ContactSection, null)
          )
        )
      );
      assert.ok(html.includes(`/ayesha-quran-academy${LOGO_WEBP_ASSET}`));
      assert.ok(html.includes(`/ayesha-quran-academy${LOGO_JPEG_ASSET}`));
      assert.ok(html.includes('/ayesha-quran-academy/laptop-mockup.svg'));
      assert.ok(html.includes('id="trial-booking-form"'));
      assert.ok(html.includes('tel:+923334674334'));
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window: unknown }).window = originalWindow;
      }
    }
  });

  it('renders Navbar mobile/desktop header logo and Footer contact links cleanly', () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window: unknown }).window = {
      location: {
        pathname: '/',
        search: '',
        hash: '',
        origin: 'https://example.com',
      },
      history: { replaceState() {}, pushState() {} },
      addEventListener() {},
      removeEventListener() {},
    };

    try {
      const html = renderToStaticMarkup(
        React.createElement(
          AuthProvider,
          null,
          React.createElement(
            RouterProvider,
            null,
            React.createElement(
              React.Fragment,
              null,
              React.createElement(Navbar, null),
              React.createElement(Footer, null)
            )
          )
        )
      );
      assert.ok(html.includes('w-9 h-9 sm:w-10 sm:h-10 lg:w-12 lg:h-12'));
      assert.ok(html.includes('aspect-square rounded-full'));
      assert.ok(html.includes('object-cover object-center'));
      assert.ok(html.includes('id="mobile-menu-toggle"'));
      assert.ok(html.includes('Ayesha Quran Academy'));
      assert.ok(html.includes('Read Online'));
      assert.ok(html.includes('Quran'));
      assert.ok(html.includes('khalilfarah3@gmail.com'));
      assert.ok(html.includes('id="footer-apk-install"'));
      assert.ok(html.includes('id="footer-install-app-btn"'));
      assert.ok(html.includes('loading="lazy"'));

      const footerHtml = renderToStaticMarkup(
        React.createElement(
          AuthProvider,
          null,
          React.createElement(RouterProvider, null, React.createElement(Footer, null))
        )
      );
      const topBarHtml = renderToStaticMarkup(React.createElement(TopBar, null));
      const contactHtml = renderToStaticMarkup(React.createElement(ContactSection, null));

      assert.equal(footerHtml.match(/\+92 333 4674334/g)?.length, 1);
      assert.equal(footerHtml.includes('0333 4674334'), false);
      assert.equal(topBarHtml.match(/\+92 333 4674334/g)?.length, 1);
      assert.equal(topBarHtml.includes('0333 4674334'), false);
      assert.equal(contactHtml.match(/\+92 333 4674334/g)?.length, 1);
      assert.equal(contactHtml.includes('0333 4674334'), false);
      assert.ok(footerHtml.includes('Chat on WhatsApp'));
      assert.ok(footerHtml.includes('https://wa.me/923334674334'));
      assert.ok(footerHtml.includes('YouTube'));
      assert.ok(footerHtml.includes('Instagram'));
      assert.ok(footerHtml.includes('Facebook'));

      const chimePath = path.join(rootDir, 'public', 'sounds', 'booking-chime.mp3');
      assert.equal(fs.existsSync(chimePath), true, 'booking-chime.mp3 must exist');
      const chimeSize = fs.statSync(chimePath).size;
      assert.ok(chimeSize > 1000 && chimeSize < 25 * 1024, `Chime MP3 must be lightweight (<25KB), got ${chimeSize}`);

      assert.ok(contactHtml.includes('id="student-phone"'));
      assert.ok(contactHtml.includes('id="student-email"'));
      assert.ok(contactHtml.includes('id="student-city"'));
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window: unknown }).window = originalWindow;
      }
    }
  });
});


