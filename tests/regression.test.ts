import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();

function collectFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

describe('Regression: Always-dark theme & teacher photo removal', () => {
  const srcFiles = collectFiles(path.join(rootDir, 'src'), ['.ts', '.tsx', '.css']);

  it('enforces dark-only color scheme in index.html and CSS without light/dark toggles', () => {
    const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(rootDir, 'src', 'index.css'), 'utf8');

    assert.ok(indexHtml.includes('<meta name="color-scheme" content="dark"'));
    assert.ok(indexHtml.includes('<meta name="theme-color" content="#0A1F1B"'));
    assert.ok(css.includes('color-scheme: dark;'));

    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      assert.equal(content.includes('theme-toggle-desktop'), false, `Unexpected toggle in ${file}`);
      assert.equal(content.includes('mobile-theme-toggle'), false, `Unexpected toggle in ${file}`);
      assert.equal(content.includes('bg-white'), false, `Unexpected white background class in ${file}`);
    }
  });

  it('keeps BookViewer strictly dark/sepia with zero light paper background', () => {
    const viewer = fs.readFileSync(path.join(rootDir, 'src', 'components', 'BookViewer.tsx'), 'utf8');
    assert.ok(viewer.includes("type ViewerTheme = 'dark' | 'sepia'"));
    assert.equal(viewer.includes("useState<ViewerTheme>('light')"), false);
  });

  it('ensures old teacher photo references remain removed and laptop mockup exists', () => {
    assert.equal(fs.existsSync(path.join(rootDir, 'public', 'laptop-mockup.svg')), true);
    const about = fs.readFileSync(path.join(rootDir, 'src', 'components', 'AboutSection.tsx'), 'utf8');
    assert.ok(about.includes('laptop-mockup.svg'));

    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      assert.equal(content.toLowerCase().includes('teacher photo'), false, `Old teacher photo text in ${file}`);
    }
  });
});

describe('Regression: Security rules, mobile header logo & production build', () => {
  const srcFiles = collectFiles(path.join(rootDir, 'src'), ['.ts', '.tsx']);

  it('never writes role: admin or raw dangerouslySetInnerHTML from client code', () => {
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      assert.equal(content.includes("role: 'admin'"), false, `Forbidden client admin role write in ${file}`);
      assert.equal(content.includes('role: "admin"'), false, `Forbidden client admin role write in ${file}`);
      assert.equal(content.includes('dangerouslySetInnerHTML'), false, `Forbidden raw HTML injection in ${file}`);
    }
  });

  it('preserves strict Firestore security rules for admin email verification & user scoping', () => {
    const rules = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');
    assert.ok(rules.includes('request.auth.token.email_verified == true'));
    assert.ok(rules.includes("incoming().role == 'user'"));
    assert.ok(rules.includes('allow list: if isAdmin();'));
    assert.ok(rules.includes('match /bookmarks/{bookmarkId}'));
  });

  it('keeps mobile header logo visible with responsive dimensions and non-shrinking wrapper', () => {
    const navbar = fs.readFileSync(path.join(rootDir, 'src', 'components', 'Navbar.tsx'), 'utf8');
    assert.ok(navbar.includes('min-w-0 flex-1 lg:flex-initial'));
    assert.ok(navbar.includes('w-9 h-9 sm:w-10 sm:h-10 lg:w-12 lg:h-12'));
    assert.equal(navbar.includes('hidden lg:block'), false);
  });

  it('produces valid relative-path GitHub Pages dist output with compressed logo & 404 SPA fallback', () => {
    const distDir = path.join(rootDir, 'dist');
    assert.equal(fs.existsSync(distDir), true, 'dist/ must exist (run npm run build first)');
    const distIndex = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

    assert.ok(distIndex.includes('./assets/'), 'Built index.html must use relative ./assets/ paths');
    assert.ok(distIndex.includes('background-color:#0A1F1B'), 'index.html must prevent white flash before CSS loads');
    assert.equal(distIndex.includes('/src/main.tsx'), false, 'Built index.html must not reference /src/main.tsx');
    assert.equal(fs.existsSync(path.join(distDir, '.nojekyll')), true, '.nojekyll must exist in dist');
    assert.equal(fs.existsSync(path.join(distDir, '404.html')), true);
    assert.equal(fs.existsSync(path.join(distDir, 'favicon.svg')), true);
    assert.equal(fs.existsSync(path.join(distDir, 'laptop-mockup.svg')), true);
    assert.equal(fs.existsSync(path.join(distDir, 'assets', 'aistudio', 'logo.webp')), true);
    assert.equal(
      fs.existsSync(path.join(distDir, 'assets', 'aistudio', 'channels4_profile.jpg_25b95385_165b98a9.jpg')),
      true
    );
  });

  it('keeps package.json and GitHub Actions workflow compatible with clean npm install on main/master', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    const esbuildSpec = String(pkg.devDependencies?.esbuild || '');
    const esbuildMinorMatch = esbuildSpec.match(/\d+\.(\d+)\./);
    assert.ok(esbuildMinorMatch && Number(esbuildMinorMatch[1]) >= 27, `esbuild (${esbuildSpec}) must be >=0.27 for vite 8`);

    const workflow = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'deploy.yml'), 'utf8');
    assert.ok(workflow.includes("'main'"));
    assert.ok(workflow.includes("'master'"));
    assert.ok(workflow.includes('path: ./dist'));
    assert.ok(workflow.includes('ayesha-quran-academy.apk'));
  });

  it('generates valid PWA manifest.json, service worker, and all required Kaaba PNG/maskable/Apple icons', () => {
    const distDir = path.join(rootDir, 'dist');
    assert.equal(fs.existsSync(path.join(distDir, 'sw.js')), true, 'sw.js must be generated');
    assert.equal(fs.existsSync(path.join(distDir, 'manifest.json')), true, 'manifest.json must be generated');

    const manifest = JSON.parse(fs.readFileSync(path.join(distDir, 'manifest.json'), 'utf8'));
    assert.equal(manifest.name, 'Ayesha Quran Academy');
    assert.ok(manifest.short_name && manifest.short_name.length <= 12);
    assert.equal(manifest.display, 'standalone');

    const requiredIcons = [
      'favicon.ico',
      'favicon-16x16.png',
      'favicon-32x32.png',
      'apple-touch-icon.png',
      'pwa-192x192.png',
      'pwa-512x512.png',
      'pwa-maskable-192x192.png',
      'pwa-maskable-512x512.png',
    ];
    for (const icon of requiredIcons) {
      assert.equal(fs.existsSync(path.join(distDir, icon)), true, `Missing icon ${icon} in dist/`);
    }

    const maskableIcons = manifest.icons.filter((i: { purpose?: string }) => i.purpose === 'maskable');
    assert.ok(maskableIcons.length >= 2, 'Maskable icons must be declared separately in manifest.json');

    const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('apple-touch-icon.png'));
    assert.ok(indexHtml.includes('manifest.json'));
  });

  it('includes Capacitor Android native project with Kaaba launcher icons across mipmaps', () => {
    assert.equal(fs.existsSync(path.join(rootDir, 'capacitor.config.json')), true);
    assert.equal(fs.existsSync(path.join(rootDir, 'android', 'app', 'build.gradle')), true);
    for (const density of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
      const base = path.join(rootDir, 'android', 'app', 'src', 'main', 'res', `mipmap-${density}`);
      assert.equal(fs.existsSync(path.join(base, 'ic_launcher.png')), true);
      assert.equal(fs.existsSync(path.join(base, 'ic_launcher_round.png')), true);
      assert.equal(fs.existsSync(path.join(base, 'ic_launcher_foreground.png')), true);
    }
  });

  it('keeps APK install controls in Footer (never top banner), enforces circular header logo img, and includes interaction CSS', () => {
    assert.equal(
      fs.existsSync(path.join(rootDir, 'src', 'components', 'MobileInstallBanner.tsx')),
      false,
      'Top MobileInstallBanner must remain removed'
    );
    const appTsx = fs.readFileSync(path.join(rootDir, 'src', 'App.tsx'), 'utf8');
    assert.equal(appTsx.includes('MobileInstallBanner'), false);

    const footerTsx = fs.readFileSync(path.join(rootDir, 'src', 'components', 'Footer.tsx'), 'utf8');
    assert.ok(footerTsx.includes('id="footer-apk-install"'));
    assert.ok(footerTsx.includes('id="footer-install-app-btn"'));

    const mediaTsx = fs.readFileSync(path.join(rootDir, 'src', 'components', 'AcademyMedia.tsx'), 'utf8');
    assert.ok(mediaTsx.includes('w-full h-full aspect-square rounded-full block object-cover object-center'));

    const indexCss = fs.readFileSync(path.join(rootDir, 'src', 'index.css'), 'utf8');
    assert.ok(indexCss.includes('.btn-interactive'));
    assert.ok(indexCss.includes('.card-interactive'));
    assert.ok(indexCss.includes('.page-enter'));
  });

  it('keeps Gemini AI server-side only, lazy-loads AssistantChatWidget, and secures trialBookings rules', () => {
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      assert.equal(content.includes('GEMINI_API_KEY'), false, `AI key referenced in client ${file}`);
      assert.equal(content.includes('@google/genai'), false, `Server SDK imported in client ${file}`);
    }

    assert.equal(fs.existsSync(path.join(rootDir, 'src', 'components', 'FloatingWhatsApp.tsx')), false);
    const appTsx = fs.readFileSync(path.join(rootDir, 'src', 'App.tsx'), 'utf8');
    assert.ok(appTsx.includes('AssistantChatWidget'));
    assert.equal(appTsx.includes('FloatingWhatsApp'), false);

    assert.equal(fs.existsSync(path.join(rootDir, 'server.ts')), true);
    assert.equal(fs.existsSync(path.join(rootDir, 'functions', 'src', 'index.ts')), true);
    assert.equal(fs.existsSync(path.join(rootDir, 'firebase.json')), true);
    assert.equal(fs.existsSync(path.join(rootDir, '.firebaserc')), true);

    const workflow = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'deploy.yml'), 'utf8');
    assert.ok(workflow.includes('VITE_ASSISTANT_FUNCTION_URL'));
    assert.ok(workflow.includes('FIREBASE_SERVICE_ACCOUNT'));
    assert.ok(workflow.includes('RESEND_API_KEY'));

    const widget = fs.readFileSync(
      path.join(rootDir, 'src', 'components', 'AssistantChatWidget.tsx'),
      'utf8'
    );
    assert.ok(widget.includes("endsWith('github.io')"));

    const rules = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');
    assert.ok(rules.includes('match /trialBookings/{bookingId}'));
    assert.ok(rules.includes('isValidTrialBooking'));
    assert.ok(rules.includes('match /adminFcmTokens/{tokenId}'));
    assert.ok(rules.includes('isValidAdminFcmToken'));
    assert.ok(rules.includes("'trial_started'"));
    assert.ok(rules.includes("'completed'"));
  });

  it('enforces local Auth persistence, Admin-only FCM tokens, Cloud Function retries, and SW push assets', () => {
    const authCtx = fs.readFileSync(path.join(rootDir, 'src', 'contexts', 'AuthContext.tsx'), 'utf8');
    assert.ok(authCtx.includes('browserLocalPersistence'));
    assert.ok(authCtx.includes('setPersistence'));

    const fnCode = fs.readFileSync(path.join(rootDir, 'functions', 'src', 'index.ts'), 'utf8');
    assert.ok(fnCode.includes("getFirestore(FIRESTORE_DATABASE_ID)"));
    assert.ok(fnCode.includes('adminFcmTokens'));
    assert.ok(fnCode.includes('sendEachForMulticast'));
    assert.ok(fnCode.includes('New Free Trial Booking!'));

    const swCode = fs.readFileSync(path.join(rootDir, 'src', 'sw.ts'), 'utf8');
    assert.ok(swCode.includes('onBackgroundMessage'));
    assert.ok(swCode.includes('notificationclick'));
    assert.ok(swCode.includes('./admin?tab=bookings'));

    const distDir = path.join(rootDir, 'dist');
    assert.equal(fs.existsSync(path.join(distDir, 'sounds', 'booking-chime.mp3')), true);
  });

  it('never exposes private admin email in public UI placeholders or error messages and prevents connection resets', () => {
    const adminLoginTsx = fs.readFileSync(
      path.join(rootDir, 'src', 'pages', 'AdminLoginPage.tsx'),
      'utf8'
    );
    assert.ok(adminLoginTsx.includes('placeholder="Enter email"'));
    assert.equal(adminLoginTsx.includes('seddingmy24'), false);

    const authCtx = fs.readFileSync(
      path.join(rootDir, 'src', 'contexts', 'AuthContext.tsx'),
      'utf8'
    );
    assert.equal(
      authCtx.includes('sent to seddingmy24@gmail.com'),
      false,
      'Verification notice must not leak admin email'
    );

    const serverTs = fs.readFileSync(path.join(rootDir, 'server.ts'), 'utf8');
    assert.ok(serverTs.includes('keepAliveTimeout = 65000'));
    assert.ok(serverTs.includes('headersTimeout = 66000'));
    assert.ok(serverTs.includes("app.set('trust proxy', 1)"));

    const viteCfg = fs.readFileSync(path.join(rootDir, 'vite.config.ts'), 'utf8');
    assert.ok(viteCfg.includes('enabled: false'));

    const mainTsx = fs.readFileSync(path.join(rootDir, 'src', 'main.tsx'), 'utf8');
    assert.ok(mainTsx.includes('import.meta.env.PROD'));
    assert.ok(mainTsx.includes('getRegistrations'));
  });
});


