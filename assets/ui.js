/** ui.js: butang memuat, ralat medan, notis ringkas dan dialog pengesahan. */
(function () {
  'use strict';
  const { icon, escapeHtml } = window.Helpers;

  /** Kunci butang semasa fn berjalan; elak klik dua kali. */
  async function sibuk(btn, teks, fn) {
    if (btn.disabled) return;
    const asal = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="pusing" aria-hidden="true"></span>' + escapeHtml(teks);
    const lambat = setTimeout(() => {
      btn.lastChild.textContent = 'Pelayan sedang dihidupkan…';
    }, window.AppConfig.SLOW_NOTICE_MS);
    try { return await fn(); }
    finally { clearTimeout(lambat); btn.disabled = false; btn.innerHTML = asal; }
  }

  function ralatMedan(input, mesej) {
    const id = input.id + '-ralat';
    let el = document.getElementById(id);
    if (!mesej) {
      if (el) el.remove();
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
      return;
    }
    if (!el) {
      el = document.createElement('p');
      el.id = id;
      el.className = 'ralat-medan';
      input.insertAdjacentElement('afterend', el);
    }
    el.textContent = mesej;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', id);
  }

  /** semakan: [[input, mesejAtauKosong], ...]. Fokus medan pertama yang salah. */
  function semakMedan(semakan) {
    let pertama = null;
    semakan.forEach(([input, mesej]) => {
      ralatMedan(input, mesej);
      if (mesej && !pertama) pertama = input;
    });
    if (pertama) pertama.focus();
    return !pertama;
  }

  // Ralat hilang sebaik sahaja medan dibetulkan
  document.addEventListener('input', e => {
    if (e.target.getAttribute && e.target.getAttribute('aria-invalid')) ralatMedan(e.target, '');
  });

  function notis(el, mesej, jenis) {
    el.className = 'notis ' + (jenis || 'ralat');
    el.textContent = mesej || '';
    el.hidden = !mesej;
  }

  let masa;
  function toast(mesej, jenis) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.setAttribute('role', 'status');
    }
    // Dialog modal berada di lapisan teratas, jadi toast perlu berada di dalamnya
    const dialog = [...document.querySelectorAll('dialog[open]')].pop();
    (dialog || document.body).appendChild(el);
    el.className = 'papar ' + (jenis || '');
    el.innerHTML = (jenis === 'ralat' ? '' : icon('sah')) + '<span>' + escapeHtml(mesej) + '</span>';
    clearTimeout(masa);
    masa = setTimeout(() => { el.className = ''; }, jenis === 'ralat' ? 7000 : 3500);
  }

  function sahkan({ tajuk, teks, ya, bahaya }) {
    return new Promise(selesai => {
      const d = document.createElement('dialog');
      d.className = 'dialog-kecil';
      d.innerHTML = '<form method="dialog"><h2>' + escapeHtml(tajuk) + '</h2><p>' + escapeHtml(teks) + '</p>' +
        '<div class="baris-butang"><button value="" class="btn btn-garis" autofocus>Batal</button>' +
        '<button value="ya" class="btn ' + (bahaya ? 'btn-bahaya' : 'btn-utama') + '">' + escapeHtml(ya) + '</button></div></form>';
      d.addEventListener('close', () => { d.remove(); selesai(d.returnValue === 'ya'); });
      document.body.appendChild(d);
      d.showModal();
    });
  }

  window.UI = { sibuk, ralatMedan, semakMedan, notis, toast, sahkan };
})();
