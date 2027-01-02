/**
 * api.js: panggilan ke API (Cloudflare Worker) dengan had masa dan mesej ralat yang jelas.
 * Ralat dilempar mempunyai .code: OFFLINE, TIMEOUT, SERVER, SESSION, DUPLICATE dan lain-lain.
 */
(function () {
  'use strict';
  const cfg = window.AppConfig;

  function ralat(code, mesej) {
    const e = new Error(mesej);
    e.code = code;
    return e;
  }

  async function panggil(url, opts) {
    const ac = new AbortController();
    const had = setTimeout(() => ac.abort(), cfg.TIMEOUT_MS);
    let teks;
    try {
      const res = await fetch(url, Object.assign({ signal: ac.signal, redirect: 'follow' }, opts));
      teks = await res.text();
    } catch (e) {
      if (ac.signal.aborted) throw ralat('TIMEOUT', 'Pelayan mengambil masa terlalu lama. Cuba semula sebentar lagi.');
      throw ralat('OFFLINE', 'Tidak dapat menghubungi pelayan. Semak sambungan internet anda dan cuba semula.');
    } finally {
      clearTimeout(had);
    }
    let json;
    try { json = JSON.parse(teks); } catch (e) {
      throw ralat('SERVER', 'Pelayan tidak dapat memproses permintaan sekarang. Cuba semula sebentar lagi.');
    }
    if (!json.ok) throw ralat(json.code || 'SERVER', json.error || 'Ralat tidak diketahui.');
    return json.data;
  }

  /** GET selamat diulang, jadi cuba sekali lagi kalau sambungan terputus. */
  async function apiGet(action, params) {
    const url = cfg.WEB_APP_URL + '?' + new URLSearchParams(Object.assign({ action }, params));
    try {
      return await panggil(url);
    } catch (e) {
      if (e.code !== 'OFFLINE' && e.code !== 'SERVER') throw e;
      await new Promise(r => setTimeout(r, 1200));
      return panggil(url);
    }
  }

  /** Badan teks biasa supaya pelayar tidak menghantar CORS preflight. */
  function apiPost(action, body) {
    return panggil(cfg.WEB_APP_URL + '?action=' + encodeURIComponent(action), {
      method: 'POST', body: JSON.stringify(body || {})
    });
  }

  window.Api = { apiGet, apiPost };
})();
