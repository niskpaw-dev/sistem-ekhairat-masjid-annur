/**
 * pindah.js: laman ini kini di Cloudflare. Pelawat yang membuka link lama GitHub Pages
 * dibawa ke halaman yang sama di alamat baru. Alamat lain tidak terjejas.
 */
(function () {
  'use strict';
  const BARU = 'https://ekhairat-annur.pages.dev/';
  if (!location.hostname.endsWith('.github.io')) return;
  const admin = /\/admin(\.html)?$/.test(location.pathname);
  location.replace(BARU + (admin ? 'admin.html' : '') + location.hash);
})();
