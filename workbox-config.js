// Workbox config for the post-export PWA step (`npm run build:pwa`):
// precaches everything `expo export -p web` writes to dist/ so the installed
// app loads (and reloads) offline.

// Deployment base path (e.g. '/aio-mind' on GitHub Pages project sites),
// taken from EXPO_BASE_URL during export; empty for root-hosted deploys.
const base = (process.env.EXPO_BASE_URL || '').replace(/\/+$/, '');

module.exports = {
  globDirectory: 'dist/',
  globPatterns: ['**/*.{js,css,html,json,png,jpg,jpeg,gif,svg,ico,webp,woff,woff2,ttf,otf}'],
  swDest: 'dist/sw.js',
  // Expo web JS bundles regularly exceed workbox's 2 MiB default.
  maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
  // If the exporter emitted absolute ('/...') manifest URLs, prefix them with
  // the deployment base so precaching doesn't hit the domain root. Relative
  // URLs are unaffected and resolve against the SW scope.
  modifyURLPrefix: base ? { '/': `${base}/` } : {},
  // App is exported with `output: 'single'` (SPA) — serve index.html for
  // offline navigations to client-side routes.
  navigateFallback: `${base}/index.html`,
  // Republished builds take over open clients on next load instead of waiting.
  skipWaiting: true,
  clientsClaim: true,
  cleanupOutdatedCaches: true,
};
