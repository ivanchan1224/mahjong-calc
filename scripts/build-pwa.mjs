import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const publicDir = path.join(root, 'public');
const iconSrc = path.join(root, 'assets', 'icon.png');
const rawBase = (process.env.PWA_BASE_PATH || '').trim();
const basePath = rawBase ? `/${rawBase.replace(/^\/+|\/+$/g, '')}` : '';

if (!fs.existsSync(distDir)) {
  console.error('dist directory not found. Run expo export --platform web first.');
  process.exit(1);
}

// 0. Ensure GitHub Pages does not ignore _expo/ directory
fs.writeFileSync(path.join(distDir, '.nojekyll'), '', 'utf8');

// 1. Write manifest.json with proper basePath & copy apple-touch-icon.png
const manifestSrc = path.join(publicDir, 'manifest.json');
if (fs.existsSync(manifestSrc)) {
  const manifest = JSON.parse(fs.readFileSync(manifestSrc, 'utf8'));
  manifest.start_url = `${basePath}/`;
  manifest.scope = `${basePath}/`;
  manifest.icons = (manifest.icons || []).map((icon) => ({
    ...icon,
    src: `${basePath}/apple-touch-icon.png`,
  }));
  fs.writeFileSync(path.join(distDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
}
if (fs.existsSync(iconSrc)) {
  fs.copyFileSync(iconSrc, path.join(distDir, 'apple-touch-icon.png'));
}

// 2. Patch dist/index.html with iOS PWA tags, native-feel CSS, and SW registration
const indexPath = path.join(distDir, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');

const pwaHeadTags = `
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="雀神計算器" />
  <meta name="theme-color" content="#051E12" />
  <link rel="manifest" href="${basePath}/manifest.json" />
  <link rel="apple-touch-icon" href="${basePath}/apple-touch-icon.png" />
  <style>
    html, body, #root {
      height: 100%;
      margin: 0;
      padding: 0;
      background-color: #082D1C;
      overscroll-behavior: none;
      -webkit-tap-highlight-color: transparent;
      -webkit-user-select: none;
      user-select: none;
      -webkit-touch-callout: none;
    }
    input, textarea {
      -webkit-user-select: text;
      user-select: text;
    }
  </style>
`;

html = html.replace(/<meta\s+name=["']viewport["'][^>]*>/i, '');
if (!html.includes('rel="manifest"')) {
  html = html.replace('</head>', `${pwaHeadTags}\n</head>`);
}

const swPath = `${basePath}/sw.js`;
const swScope = `${basePath}/`;
const swRegisterScript = `
  <script>
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('${swPath}', { scope: '${swScope}' }).catch(function () {});
      });
    }
  </script>
`;

if (!html.includes('serviceWorker.register')) {
  html = html.replace('</body>', `${swRegisterScript}\n</body>`);
}

fs.writeFileSync(indexPath, html, 'utf8');

// 3. Walk dist/ to generate exact precache manifest for offline use
function walk(dir, base = '') {
  const urls = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'sw.js' || entry.name === '.nojekyll') continue;
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      urls.push(...walk(full, rel));
    } else {
      urls.push(`${basePath}/${rel.replace(/\\/g, '/')}`);
    }
  }
  return urls;
}

const precacheUrls = Array.from(new Set([`${basePath}/`, ...walk(distDir)]));
const buildHash = crypto
  .createHash('sha256')
  .update(precacheUrls.join('|') + fs.readFileSync(indexPath, 'utf8'))
  .digest('hex')
  .slice(0, 12);

const fallbackIndex = `${basePath}/index.html`;
const swSource = `// Auto-generated offline Service Worker for Mahjong Calc PWA
const CACHE_NAME = 'mahjong-calc-${buildHash}';
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};
const FALLBACK_INDEX = '${fallbackIndex}';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match(FALLBACK_INDEX).then((cached) => {
        const networkFetch = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(FALLBACK_INDEX, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
`;

fs.writeFileSync(path.join(distDir, 'sw.js'), swSource, 'utf8');
console.log(`PWA ready (base="${basePath || '/'}"): cached ${precacheUrls.length} files in dist/sw.js (${buildHash})`);
