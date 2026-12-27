/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "website.html",
    "revision": "dd06ddd8eaf9e39c0e40332533cba8b6"
  }, {
    "url": "terms.html",
    "revision": "cbbd62c25945889fd21b4d214a1f5ae0"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "bacffb4fd05de3e4cdbe634c7e57f225"
  }, {
    "url": "pwa-512x512.png",
    "revision": "d51e1ffe8a9478e27b4b2e7d55dcb7f4"
  }, {
    "url": "pwa-192x192.png",
    "revision": "d084615aac292c663bebb8667883ebd1"
  }, {
    "url": "privacy.html",
    "revision": "5d28604d970367830e42c6043c810871"
  }, {
    "url": "index.html",
    "revision": "2e78b911e38e2799081d95cac9abc5e5"
  }, {
    "url": "icon.svg",
    "revision": "7ea1dca80496163e1e53bcaa1774d185"
  }, {
    "url": "favicon.ico",
    "revision": "01a13301087f9b6a39965f21ca4b6e8e"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "8ec69e87b8247bee06673af52f307423"
  }, {
    "url": "assets/worker-D0OoPRnM.js",
    "revision": null
  }, {
    "url": "assets/index-DwWBUg_n.css",
    "revision": null
  }, {
    "url": "assets/index-DjtHjhvF.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "8ec69e87b8247bee06673af52f307423"
  }, {
    "url": "icon.svg",
    "revision": "7ea1dca80496163e1e53bcaa1774d185"
  }, {
    "url": "pwa-192x192.png",
    "revision": "d084615aac292c663bebb8667883ebd1"
  }, {
    "url": "pwa-512x512.png",
    "revision": "d51e1ffe8a9478e27b4b2e7d55dcb7f4"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "bacffb4fd05de3e4cdbe634c7e57f225"
  }, {
    "url": "manifest.webmanifest",
    "revision": "b031c5a0850206105783e869d39314e4"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
