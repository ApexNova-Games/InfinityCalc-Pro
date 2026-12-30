import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

type BuildTarget = 'web' | 'android' | 'ios' | 'itch';

function resolveTarget(): BuildTarget {
  const raw = (process.env.VITE_APP_TARGET || 'web').toLowerCase().trim();
  if (raw === 'android' || raw === 'ios' || raw === 'itch') return raw;
  return 'web';
}

const target = resolveTarget();
const isWebBuild = target === 'web';

const OUT_DIRS: Record<BuildTarget, string> = {
  web: 'dist',
  android: 'dist-android',
  ios: 'dist-ios',
  itch: 'dist-itch',
};

const ADSENSE_SCRIPT_SRC =
  'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3576465233830947';

/**
 * Injects the Google AdSense loader script ONLY into the Web production/dev build.
 * Android, iOS, and itch.io builds never receive any AdSense script tag, publisher ID, or ads.txt.
 */
function adsenseWebOnlyPlugin(): Plugin {
  return {
    name: 'infinitycalc-adsense-web-only',
    transformIndexHtml(html) {
      if (!isWebBuild) return html;
      if (html.includes(ADSENSE_SCRIPT_SRC)) return html;
      const tag = `    <script async src="${ADSENSE_SCRIPT_SRC}" crossorigin="anonymous"></script>\n`;
      return html.replace('</head>', `${tag}  </head>`);
    },
    closeBundle() {
      if (isWebBuild) return;
      const adsTxt = path.join(process.cwd(), OUT_DIRS[target], 'ads.txt');
      if (fs.existsSync(adsTxt)) {
        fs.unlinkSync(adsTxt);
      }
    },
  };
}

function itchPwaStubPlugin(): Plugin {
  const virtualId = 'virtual:pwa-register';
  const resolvedId = '\0' + virtualId;
  return {
    name: 'infinitycalc-itch-pwa-stub',
    resolveId(id) {
      if (id === virtualId) return resolvedId;
      return null;
    },
    load(id) {
      if (id === resolvedId) {
        return `export function registerSW() { return async () => {}; }`;
      }
      return null;
    },
  };
}

const plugins = [
  tailwindcss(),
  adsenseWebOnlyPlugin(),
];

if (target === 'itch') {
  plugins.push(itchPwaStubPlugin());
} else {
  plugins.push(
    ...VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icon.svg',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-maskable-512x512.png',
      ],
      manifest: {
        id: '/',
        name: 'InfinityCalc Pro',
        short_name: 'InfinityCalc',
        description:
          'Zero-timeout scientific and big-number calculator by ApexNova Games with offline BigInt Web Worker math, Math Lab graphing & solvers, mini-games, and Fun Zone tools.',
        theme_color: '#0c0e12',
        background_color: '#0c0e12',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,ico,png,svg,woff,woff2}', 'index.html'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [
          /^\/api\//,
          /^\/ads\.txt$/,
          /^\/robots\.txt$/,
          /^\/sitemap\.xml$/,
          /\.html$/i,
          /^\/(privacy|terms|about|guides|faq|contact|website)\/?$/i,
        ],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
        type: 'module',
      },
    }),
  );
}

export default defineConfig({
  base: target === 'itch' ? './' : '/',
  define: {
    __APP_TARGET__: JSON.stringify(target),
    __IS_WEB_BUILD__: JSON.stringify(isWebBuild),
  },
  plugins,
  build: {
    outDir: OUT_DIRS[target],
    emptyOutDir: true,
  },
  worker: {
    format: 'es',
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    hmr: false,
    ws: false,
  },
});
