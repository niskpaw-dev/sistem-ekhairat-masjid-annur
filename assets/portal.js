/** portal.js: halaman awam (index.html) */
(function () {
  'use strict';
  const { digits, escapeHtml, fmtIC, fmtTel, icSah, attachMask, waLink, icon, applyConfig } = window.Helpers;
  const { apiGet, apiPost } = window.Api;
  const { sibuk, semakMedan, notis } = window.UI;
  const cfg = window.AppConfig;
  const $ = id => document.getElementById(id);

  const KUNCI_ZON = 'khairat_annur_zon';
  const KUNCI_DRAF = 'khairat_annur_draf';
  const MEDAN = ['nama', 'ic', 'tel', 'zon', 'alamat'];
  const MAKS_TANGGUNGAN = 20;

  let tanggungan = [];
  let langkah = 1;
  let cubaanTidakPasti = false; // sambungan terputus semasa menghantar

  // ----- Navigasi: #utama, #daftar, #semak (butang Back berfungsi) -----
  const HALAMAN = ['utama', 'daftar', 'semak'];
  function papar(fokus) {
    const h = location.hash.slice(1);
    if (h && !HALAMAN.includes(h)) return; // contohnya pautan "Terus ke kandungan"
    const hal = HALAMAN.includes(h) ? h : 'utama';
    HALAMAN.forEach(x => { $('page-' + x).hidden = x !== hal; });
    document.querySelectorAll('[data-nav]').forEach(a => {
      if (a.dataset.nav === hal) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (fokus) {
      window.scrollTo(0, 0);
      const t = $('page-' + hal).querySelector('h1');
      if (t) t.focus({ preventScroll: true });
    }
  }

  function keLangkah(n) {
    langkah = n;
    document.querySelectorAll('.langkah').forEach(s => { s.hidden = +s.dataset.langkah !== n; });
    document.querySelectorAll('.senarai-langkah li').forEach((li, i) => {
      li.className = i + 1 < n ? 'siap' : '';
      if (i + 1 === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    $('bar').value = n;
    $('teks-langkah').textContent = 'Langkah ' + n + ' daripada 4';
    notis($('notis-hantar'), '');
    if (n === 4) isiSemakan();
    window.scrollTo(0, 0);
    document.querySelector('.langkah[data-langkah="' + n + '"] h2').focus({ preventScroll: true });
    simpanDraf();
  }

  // ----- Zon: papar salinan terakhir dahulu, kemudian kemas kini dari pelayan -----
  function isiZon(senarai) {
    const pilih = $('zon'), semasa = pilih.value || pilih.dataset.draf || '';
    pilih.innerHTML = '<option value="">Pilih zon</option>' +
      senarai.map(z => '<option>' + escapeHtml(z) + '</option>').join('');
    if (senarai.includes(semasa)) pilih.value = semasa;
    pilih.disabled = false;
  }

  async function muatZon() {
    let ada = false;
    $('zon-gagal').hidden = true;
    try {
      const simpan = JSON.parse(localStorage.getItem(KUNCI_ZON));
      if (Array.isArray(simpan) && simpan.length) { isiZon(simpan); ada = true; }
    } catch (e) { /* tiada salinan */ }
    try {
      const baru = await apiGet('getZon');
      isiZon(baru);
      try { localStorage.setItem(KUNCI_ZON, JSON.stringify(baru)); } catch (e) { /* mod peribadi */ }
    } catch (e) {
      if (!ada) {
        $('zon').innerHTML = '<option value="">Senarai zon belum dimuatkan</option>';
        $('zon-gagal').hidden = false;
      }
    }
  }

  // ----- Draf: kekal kalau halaman dimuat semula, hilang bila tab ditutup -----
  function simpanDraf() {
    const d = { langkah, tanggungan };
    MEDAN.forEach(m => { d[m] = $(m).value; });
    try { sessionStorage.setItem(KUNCI_DRAF, JSON.stringify(d)); } catch (e) { /* mod peribadi */ }
  }
  function muatDraf() {
    try {
      const d = JSON.parse(sessionStorage.getItem(KUNCI_DRAF));
      if (!d) return;
      MEDAN.forEach(m => { if (m !== 'zon') $(m).value = d[m] || ''; });
      $('zon').dataset.draf = d.zon || '';
      tanggungan = Array.isArray(d.tanggungan) ? d.tanggungan : [];
      paparTanggungan();
    } catch (e) { /* draf rosak, abaikan */ }
  }
  function buangDraf() { try { sessionStorage.removeItem(KUNCI_DRAF); } catch (e) { /* mod peribadi */ } }

  // ----- Semakan setiap langkah -----
  function semakLangkah(n) {
    if (n === 1) {
      const d = digits($('ic').value).length;
      return semakMedan([
        [$('nama'), $('nama').value.trim().length < 3 ? 'Isi nama penuh seperti dalam kad pengenalan.' : ''],
        [$('ic'), icSah($('ic').value) ? '' : d === 12 ? 'Semak semula No. IC. Tarikh lahir di hadapan tidak sah.' : d ? 'No. IC perlu 12 digit. Anda telah mengisi ' + d + ' digit.' : 'Isi No. IC 12 digit.']
      ]);
    }
    if (n === 2) {
      return semakMedan([
        [$('tel'), digits($('tel').value).length < 9 ? 'Isi nombor telefon yang lengkap.' : ''],
        [$('zon'), $('zon').value ? '' : 'Pilih zon tempat tinggal anda.']
      ]);
    }
    if (n === 3) {
      // Tanggungan yang sudah ditaip tetapi belum ditekan "Tambah" tidak boleh hilang begitu sahaja
      const separuh = ['t-nama', 't-ic', 't-tel'].some(x => $(x).value.trim());
      return separuh ? tambahTanggungan() : true;
    }
    return true;
  }

  function tambahTanggungan() {
    const n = $('t-nama'), i = $('t-ic'), t = $('t-tel');
    const ic = digits(i.value), tel = digits(t.value);
    let ralatIC = '';
    if (!icSah(ic)) ralatIC = 'Isi No. IC 12 digit yang sah.';
    else if (ic === digits($('ic').value)) ralatIC = 'No. IC ini sama dengan No. IC anda.';
    else if (tanggungan.some(x => x.ic === ic)) ralatIC = 'No. IC ini sudah ada dalam senarai.';
    const ok = semakMedan([
      [n, n.value.trim().length < 3 ? 'Isi nama penuh tanggungan.' : tanggungan.length >= MAKS_TANGGUNGAN ? 'Maksimum 20 tanggungan. Hubungi pihak khairat untuk menambah lagi.' : ''],
      [i, ralatIC],
      [t, tel && tel.length < 9 ? 'Nombor telefon tidak lengkap. Boleh dikosongkan.' : '']
    ]);
    if (!ok) return false;
    tanggungan.push({ nama: n.value.trim().replace(/\s+/g, ' ').toUpperCase(), ic, tel });
    n.value = i.value = t.value = '';
    paparTanggungan();
    simpanDraf();
    return true;
  }

  const barisTanggungan = (t, butang) => '<li><div><strong>' + escapeHtml(t.nama) + '</strong><span>' +
    fmtIC(t.ic) + (t.tel ? ', ' + fmtTel(t.tel) : '') + '</span></div>' + butang + '</li>';

  function paparTanggungan() {
    $('senarai-tanggungan').innerHTML = tanggungan.map((t, i) => barisTanggungan(t,
      '<button type="button" class="btn-ikon" data-buang="' + i + '" aria-label="Buang ' + escapeHtml(t.nama) + '">' + icon('padam') + '</button>')).join('');
    $('btn-langkau').textContent = tanggungan.length ? 'Seterusnya' : 'Tiada tanggungan, teruskan';
  }

  function isiSemakan() {
    $('r-nama').textContent = $('nama').value.trim().toUpperCase();
    $('r-ic').textContent = $('ic').value;
    $('r-tel').textContent = $('tel').value;
    $('r-zon').textContent = $('zon').value;
    $('r-alamat').textContent = $('alamat').value.trim() || 'Tidak diisi';
    $('r-tang').innerHTML = tanggungan.length ? tanggungan.map(t => barisTanggungan(t, '')).join('') : '<li>Tiada</li>';
  }

  async function hantar(e) {
    e.preventDefault();
    if (langkah < 4) { if (semakLangkah(langkah)) keLangkah(langkah + 1); return; }
    for (const n of [1, 2]) if (!semakLangkah(n)) { keLangkah(n); semakLangkah(n); return; }

    const nama = $('nama').value.trim().replace(/\s+/g, ' ').toUpperCase();
    notis($('notis-hantar'), '');
    await sibuk($('btn-hantar'), 'Menghantar…', async () => {
      try {
        await apiPost('daftarAhli', {
          nama, ic: digits($('ic').value), tel: digits($('tel').value), zon: $('zon').value,
          alamat: $('alamat').value.trim(), tanggungan, laman: $('laman').value
        });
        buangDraf();
        cubaanTidakPasti = false;
        $('formDaftar').reset();
        delete $('zon').dataset.draf;
        tanggungan = [];
        paparTanggungan();
        $('borang').hidden = true;
        $('berjaya').hidden = false;
        $('b-nama').textContent = nama;
        $('b-wa').href = waLink(cfg.WHATSAPP_NO, 'Assalamualaikum. Saya ' + nama + ' baru mendaftar sebagai ahli khairat ' + cfg.MASJID_SHORT + '. Mohon maklumat bayaran.');
        window.scrollTo(0, 0);
        $('berjaya').querySelector('h1').focus({ preventScroll: true });
      } catch (x) {
        let m = x.message;
        if (x.code === 'OFFLINE' || x.code === 'TIMEOUT') {
          cubaanTidakPasti = true;
          m += ' Maklumat yang diisi masih tersimpan di sini.';
        } else if (x.code === 'DUPLICATE') {
          m = cubaanTidakPasti
            ? 'No. IC ini sudah ada dalam rekod. Pendaftaran anda mungkin telah diterima semasa cubaan tadi. Sila semak status anda.'
            : 'No. IC ini sudah berdaftar. Sila semak status anda, atau hubungi pihak khairat jika maklumat perlu dikemas kini.';
        } else if (x.code === 'ZON') {
          muatZon();
        }
        notis($('notis-hantar'), m);
        $('notis-hantar').scrollIntoView({ block: 'center' });
      }
    });
  }

  // ----- Semak status -----
  const STATUS = {
    'aktif':       ['aktif', 'Aktif', 'Keahlian anda telah disahkan.'],
    'pending':     ['tunggu', 'Menunggu pengesahan', 'Hubungi pihak khairat untuk urusan bayaran.'],
    'tidak aktif': ['tidak', 'Tidak aktif', 'Hubungi pihak khairat untuk maklumat lanjut.']
  };

  async function semak(e) {
    e.preventDefault();
    const ic4 = $('icSemak').value, hasil = $('hasil');
    if (!semakMedan([[$('icSemak'), /^\d{4}$/.test(ic4) ? '' : 'Isi 4 digit terakhir No. IC.']])) return;
    hasil.innerHTML = '';
    await sibuk($('btn-semak'), 'Menyemak…', async () => {
      try {
        const data = await apiGet('semakStatus', { ic4 });
        if (!data.length) {
          hasil.innerHTML = '<div class="kosong"><h2>Tiada rekod bagi ' + ic4 + '</h2><p>Semak semula 4 digit terakhir No. IC ketua keluarga yang didaftarkan. Jika anda belum mendaftar, <a href="#daftar">isi borang pendaftaran</a>.</p></div>';
          return;
        }
        hasil.innerHTML = (data.length > 1 ? '<p class="nota">' + data.length + ' rekod mempunyai 4 digit yang sama. Cari nama anda.</p>' : '') +
          data.map(x => {
            const s = STATUS[String(x.status).toLowerCase()] || ['tunggu', x.status, ''];
            return '<article class="rekod ' + s[0] + '"><h2>' + escapeHtml(x.nama) + '</h2><p><strong>' + escapeHtml(s[1]) + '</strong>' + (s[2] ? ' ' + s[2] : '') + '</p></article>';
          }).join('') + '<p class="nota">Sebahagian nama dilindungi untuk menjaga privasi ahli.</p>';
      } catch (x) {
        hasil.innerHTML = '<p class="notis ralat">' + escapeHtml(x.message) + '</p>';
      }
    });
  }

  // ----- Mula -----
  applyConfig();
  document.querySelectorAll('[data-wa]').forEach(a => {
    a.href = waLink(cfg.WHATSAPP_NO, 'Assalamualaikum. Saya ingin bertanya tentang khairat ' + cfg.MASJID_SHORT + '.');
  });
  attachMask($('ic'), fmtIC); attachMask($('t-ic'), fmtIC);
  attachMask($('tel'), fmtTel); attachMask($('t-tel'), fmtTel);
  attachMask($('icSemak'), v => digits(v).slice(0, 4));

  muatDraf();
  paparTanggungan();
  muatZon();
  window.addEventListener('hashchange', () => papar(true));
  papar(false);

  $('formDaftar').addEventListener('submit', hantar);
  $('formDaftar').addEventListener('change', simpanDraf);
  $('formSemak').addEventListener('submit', semak);
  $('btn-tambah').addEventListener('click', () => { if (tambahTanggungan()) $('t-nama').focus(); });
  $('btn-zon-semula').addEventListener('click', muatZon);
  $('btn-daftar-lagi').addEventListener('click', () => {
    $('berjaya').hidden = true; $('borang').hidden = false; keLangkah(1);
  });
  document.addEventListener('click', e => {
    const ke = e.target.closest('[data-ke]');
    if (ke) return keLangkah(+ke.dataset.ke);
    const buang = e.target.closest('[data-buang]');
    if (buang) { tanggungan.splice(+buang.dataset.buang, 1); paparTanggungan(); simpanDraf(); }
  });
})();
