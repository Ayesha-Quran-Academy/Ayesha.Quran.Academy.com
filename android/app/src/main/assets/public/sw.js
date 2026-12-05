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
define(['./workbox-b1bafff1'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "aba0d6b8e1471f66debc4db42ecbeb98"
  }, {
    "url": "pwa-maskable-192x192.png",
    "revision": "4004ffa52157325c7c9d0e901b8287c5"
  }, {
    "url": "pwa-512x512.png",
    "revision": "9b2f41b495b60a4f81714f16eeb98234"
  }, {
    "url": "pwa-192x192.png",
    "revision": "fcbfbdc4f9f83a536fa5740f37ed145e"
  }, {
    "url": "laptop-mockup.svg",
    "revision": "54a5ee87f730cba8cd8e2207afa9b5f1"
  }, {
    "url": "index.html",
    "revision": "254934f7f3eec559a1a0c85624755016"
  }, {
    "url": "favicon.svg",
    "revision": "b0b6fd03a4dbe08863a7f2bd9ea6ed6f"
  }, {
    "url": "favicon.ico",
    "revision": "43b2adfbe7b373d2833b53405109812d"
  }, {
    "url": "favicon-48x48.png",
    "revision": "ca4cb3a782ca27b4a29190b207a574c4"
  }, {
    "url": "favicon-32x32.png",
    "revision": "5f54da557db1e9e87c33c9ee43c5506a"
  }, {
    "url": "favicon-16x16.png",
    "revision": "cb8b56a1eec3f7fb6e72bf18be0d6599"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "0a7787b832641ebb8746c70a354c566d"
  }, {
    "url": "404.html",
    "revision": "63ae239ed6138e63443fade19ac4d450"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/models-Cwb3L2iN.js",
    "revision": null
  }, {
    "url": "assets/index.esm-DHGufyTf.js",
    "revision": null
  }, {
    "url": "assets/index.esm-CrU747-k.js",
    "revision": null
  }, {
    "url": "assets/index.esm-BGwx40Bx.js",
    "revision": null
  }, {
    "url": "assets/index-Dy9k_LPV.js",
    "revision": null
  }, {
    "url": "assets/index-Bz0o1MyB.css",
    "revision": null
  }, {
    "url": "assets/firestoreService-ojL8lvLc.js",
    "revision": null
  }, {
    "url": "assets/firebase-BvRXy6Er.js",
    "revision": null
  }, {
    "url": "assets/QuranPage-9SoI8k9o.js",
    "revision": null
  }, {
    "url": "assets/LoginPage-Cw3QfLZy.js",
    "revision": null
  }, {
    "url": "assets/LibraryPage-DXOKhKbq.js",
    "revision": null
  }, {
    "url": "assets/BookmarksPage-DMWBwC5w.js",
    "revision": null
  }, {
    "url": "assets/BookViewer-Do_dZMTK.js",
    "revision": null
  }, {
    "url": "assets/AdminPage-Kxmfl1D5.js",
    "revision": null
  }, {
    "url": "assets/AdminLoginPage-C7_3QE1g.js",
    "revision": null
  }, {
    "url": "assets/aistudio/logo.webp",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "0a7787b832641ebb8746c70a354c566d"
  }, {
    "url": "favicon-16x16.png",
    "revision": "cb8b56a1eec3f7fb6e72bf18be0d6599"
  }, {
    "url": "favicon-32x32.png",
    "revision": "5f54da557db1e9e87c33c9ee43c5506a"
  }, {
    "url": "favicon.ico",
    "revision": "43b2adfbe7b373d2833b53405109812d"
  }, {
    "url": "pwa-192x192.png",
    "revision": "fcbfbdc4f9f83a536fa5740f37ed145e"
  }, {
    "url": "pwa-512x512.png",
    "revision": "9b2f41b495b60a4f81714f16eeb98234"
  }, {
    "url": "pwa-maskable-192x192.png",
    "revision": "4004ffa52157325c7c9d0e901b8287c5"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "aba0d6b8e1471f66debc4db42ecbeb98"
  }, {
    "url": "manifest.json",
    "revision": "38173c8615c858f327c564fdd17fe43c"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/\/downloads\/.*\.apk$/i]
  }));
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
  workbox.registerRoute(/^https:\/\/api\.quran\.com\/.*/i, new workbox.StaleWhileRevalidate({
    "cacheName": "quran-api-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 60,
      maxAgeSeconds: 1209600
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
