// Completes the web export into a proper PWA. `expo export` does not emit a web
// manifest, so this writes manifest.json, copies the PWA icons and the service
// worker into the export, and links them from index.html. The root
// `pnpm web:build` runs the export and this script in one go.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(here, '..');
const dist = join(appRoot, 'dist');

if (!existsSync(join(dist, 'index.html'))) {
  console.error('finish-web-export: no dist/index.html — run `expo export --platform web` first.');
  process.exit(1);
}

const indexPath = join(dist, 'index.html');
let html = readFileSync(indexPath, 'utf8');

// 1. Icons: copy the PWA set next to the bundle.
const iconSrc = join(appRoot, 'assets', 'pwa');
const iconOut = join(dist, 'pwa');
mkdirSync(iconOut, { recursive: true });
for (const file of readdirSync(iconSrc)) {
  copyFileSync(join(iconSrc, file), join(iconOut, file));
}

// 2. Service worker at the site root, so its scope covers the whole app.
copyFileSync(join(appRoot, 'pwa', 'sw.js'), join(dist, 'sw.js'));

// 3. Web app manifest (Chrome/Edge/Android installability).
const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? 'Rent Alert';
const manifest = {
  name: title,
  short_name: 'Rent Alert',
  description: 'Direct landlord-to-tenant rentals across Ghana, with proximity alerts. No agents.',
  lang: 'en',
  dir: 'ltr',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'portrait-primary',
  background_color: '#F7F2EA',
  theme_color: '#B84F2A',
  icons: [
    { src: '/pwa/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/pwa/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/pwa/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    { src: '/pwa/maskable-1024.png', sizes: '1024x1024', type: 'image/png', purpose: 'maskable' },
  ],
};
writeFileSync(join(dist, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

// 4. Link the manifest, the apple touch icon and the standalone hints from the page.
// (theme-color and description metas are already emitted by expo export.)
if (!html.includes('rel="manifest"')) {
  const tags = [
    '<link rel="manifest" href="/manifest.json">',
    '<link rel="apple-touch-icon" href="/pwa/apple-touch-icon-180.png">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-title" content="Rent Alert">',
  ].join('\n');
  html = html.replace('</head>', `${tags}\n</head>`);
  writeFileSync(indexPath, html);
}

console.log('finish-web-export: manifest.json, pwa/ icons and sw.js are in dist/ — deploy the folder as a static site.');