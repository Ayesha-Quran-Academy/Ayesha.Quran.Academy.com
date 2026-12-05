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
  });
});
