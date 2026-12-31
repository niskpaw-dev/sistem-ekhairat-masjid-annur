/** helpers.js: format, semakan input dan ikon. Tiada panggilan rangkaian di sini. */
(function () {
  'use strict';

  const digits = s => String(s == null ? '' : s).replace(/\D/g, '');

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  /** 010203045678 menjadi 010203-04-5678 */
  function fmtIC(v) {
    const d = digits(v).slice(0, 12);
    return [d.slice(0, 6), d.slice(6, 8), d.slice(8)].filter(Boolean).join('-');
  }

  /** 0123456789 menjadi 012 345 6789 */
  function fmtTel(v) {
    const d = digits(v).slice(0, 11);
    const tengah = d.length > 10 ? 7 : 6;
    return [d.slice(0, 3), d.slice(3, tengah), d.slice(tengah)].filter(Boolean).join(' ');
  }

  function icSah(v) {
    const d = digits(v), bulan = +d.slice(2, 4), hari = +d.slice(4, 6);
    return d.length === 12 && bulan >= 1 && bulan <= 12 && hari >= 1 && hari <= 31;
  }

  /** Format semasa menaip tanpa melompatkan kursor. */
  function attachMask(el, fmt) {
    if (!el) return;
    el.addEventListener('input', () => {
      const sebelum = digits(el.value.slice(0, el.selectionStart)).length;
      el.value = fmt(el.value);
      let pos = 0, n = 0;
      while (n < sebelum && pos < el.value.length) if (/\d/.test(el.value[pos++])) n++;
      el.setSelectionRange(pos, pos);
    });
  }

  function debounce(fn, ms) {
    let t;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  }

  /** Pautan WhatsApp. Nombor 01x ditukar kepada 601x. */
  function waLink(no, mesej) {
    const d = digits(no).replace(/^0/, '60');
    return 'https://wa.me/' + d + (mesej ? '?text=' + encodeURIComponent(mesej) : '');
  }

  const IKON = {
    rumah:  '<path d="M4 11.5 12 5l8 6.5V20h-5v-5H9v5H4z"/>',
    borang: '<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M9 11h6M9 15h6"/>',
    cari:   '<circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4.5 4.5"/>',
    mesej:  '<path d="M4.5 19.5 6 15.6A7.8 7.8 0 1 1 9 18.4z"/>',
    padam:  '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.5 11v5M13.5 11v5"/>',
    tutup:  '<path d="m6 6 12 12M18 6 6 18"/>',
    segar:  '<path d="M19 12a7 7 0 1 1-2.2-5.1M19 4v4h-4"/>',
    keluar: '<path d="M10 4.5H5v15h5M14 8l4 4-4 4M18 12H9"/>',
    tambah: '<path d="M12 5v14M5 12h14"/>',
    kanan:  '<path d="m9 6 6 6-6 6"/>',
    sah:    '<path d="m5 12.5 4.5 4.5L19 7.5"/>'
  };
  function icon(nama) {
    return '<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true">' + (IKON[nama] || '') + '</svg>';
  }

  const LOGO_GANTI = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="24" fill="#04140E"/>' +
    '<path d="M14 37V23c0-6 6-8 10-13 4 5 10 7 10 13v14M19 37V25c0-3 3-4.500 5-7 2 2.500 5 4 5 7v12" fill="none" stroke="#D9B96B" stroke-width="1.800"/></svg>');

  function applyConfig() {
    const cfg = window.AppConfig;
    document.querySelectorAll('[data-cfg-text]').forEach(el => { el.textContent = cfg[el.dataset.cfgText] || el.textContent; });
    document.querySelectorAll('[data-icon]').forEach(el => { el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)); });
    document.querySelectorAll('img[data-logo]').forEach(el => {
      el.addEventListener('error', () => { el.src = LOGO_GANTI; }, { once: true });
      el.src = (el.dataset.logo === 'simbol' ? cfg.LOGO_SIMBOL_URL : cfg.LOGO_URL) || LOGO_GANTI;
    });
  }

  window.Helpers = { digits, escapeHtml, fmtIC, fmtTel, icSah, attachMask, debounce, waLink, icon, applyConfig };
})();
