/** admin.js: papan pentadbiran (admin.html) */
(function () {
  'use strict';
  const { digits, escapeHtml, fmtIC, fmtTel, icSah, attachMask, debounce, waLink, icon, applyConfig } = window.Helpers;
  const { sibuk, semakMedan, ralatMedan, toast, sahkan } = window.UI;
  const Auth = window.Auth;
  const cfg = window.AppConfig;
  const $ = id => document.getElementById(id);

  const STATUS = [['Pending', 'Menunggu'], ['Aktif', 'Aktif'], ['Tidak Aktif', 'Tidak aktif']];
  const kunciStatus = s => (STATUS.find(x => x[0].toLowerCase() === String(s).toLowerCase()) || [s])[0];
  const labelStatus = s => (STATUS.find(x => x[0] === s) || [s, s])[1];
  const kelasStatus = s => ({ 'Aktif': 'aktif', 'Tidak Aktif': 'tidak' })[s] || 'tunggu';

  const PERANAN = { pentadbir: 'Pentadbir', biro: 'Biro Khairat', bendahari: 'Bendahari', wakil_zon: 'Wakil zon' };
  const KUNCI_NAMA = 'khairat_admin_nama';
  const paparIC = ic => String(ic).includes('•') ? ic : fmtIC(ic);   // IC bertopeng dipapar seperti diterima

  let ahli = [], zon = [];
  let pengguna = { nama: '', peranan: '' };
  // Pelayan tetap penentu sebenar. Ini hanya supaya butang yang akan ditolak tidak dipaparkan.
  const bolehUbah = () => ['pentadbir', 'biro'].includes(pengguna.peranan);
  let tapisStatus = '';
  let buka = null;       // ahli yang sedang dibuka dalam laci
  let asalBorang = '';   // untuk kesan perubahan yang belum disimpan

  // ----- Data & sesi -----
  function terima(data) {
    if (!data || !Array.isArray(data.ahli) || !Array.isArray(data.zon)) {
      throw new Error('Jawapan pelayan tidak lengkap. Muat semula halaman dan cuba lagi.');
    }
    ahli = data.ahli.map(a => Object.assign(a, { status: kunciStatus(a.status) }))
      .sort((a, b) => (b.tarikh || 0) - (a.tarikh || 0));
    zon = data.zon;
    if (data.pengguna) ikutPeranan(data.pengguna);
    const pilih = $('tapis-zon').value;
    const semua = [...new Set(zon.concat(ahli.map(a => a.zon)))].filter(Boolean).sort((a, b) => a.localeCompare(b));
    $('tapis-zon').innerHTML = '<option value="">Semua zon</option>' + semua.map(z => '<option>' + escapeHtml(z) + '</option>').join('');
    if (semua.includes(pilih)) $('tapis-zon').value = pilih;
    papar();
  }

  function ikutPeranan(p) {
    // Orang lain log masuk selepas sesi tamat: jangan tinggalkan laci orang sebelumnya terbuka
    if (buka && pengguna.nama && p.nama !== pengguna.nama) $('laci').close();
    pengguna = p;
    const ubah = bolehUbah();
    $('siapa').textContent = p.nama + ', ' + (PERANAN[p.peranan] || p.peranan);
    $('btn-zon').hidden = p.peranan !== 'pentadbir';
    $('btn-simpan').hidden = $('formTang').hidden = $('t-nota').hidden = !ubah;
    $('e-catatan').closest('.medan').hidden = p.peranan === 'wakil_zon';
    $('e-catatan').placeholder = ubah ? 'Contoh: resit bayaran, waris untuk dihubungi' : '';
  }

  function mintaMasuk(teks) {
    $('mula').hidden = true;
    if (teks) $('masuk-teks').textContent = teks;
    if (!$('masuk').open) $('masuk').showModal();
    if (!$('logmasuk').value) { try { $('logmasuk').value = localStorage.getItem(KUNCI_NAMA) || ''; } catch (e) { /* mod peribadi */ } }
    $($('logmasuk').value ? 'katalaluan' : 'logmasuk').focus();
  }

  async function mula() {
    if (!Auth.loadToken()) return mintaMasuk();
    try {
      terima(await Auth.post('adminGetAll'));
      $('mula').hidden = true;
      $('papan').hidden = false;
    } catch (e) {
      if (e.code === 'SESSION') return; // dikendalikan oleh event session-expired
      $('mula').innerHTML = '<p class="notis ralat">' + escapeHtml(e.message) + '</p><button class="btn btn-utama" id="btn-semula">Cuba semula</button>';
      $('btn-semula').addEventListener('click', () => location.reload());
    }
  }

  async function masuk(e) {
    e.preventDefault();
    const pw = $('katalaluan'), nm = $('logmasuk'), nama = nm.value.trim();
    if (!semakMedan([[nm, nama ? '' : 'Isi nama log masuk.'], [pw, pw.value ? '' : 'Isi kata laluan.']])) return;
    await sibuk($('btn-masuk'), 'Menyemak…', async () => {
      try {
        const data = await window.Api.apiPost('adminLogin', { username: nama, password: pw.value });
        Auth.saveToken(data.token);
        pw.value = '';
        try { localStorage.setItem(KUNCI_NAMA, nama); } catch (e) { /* mod peribadi */ }
        terima(data);
        $('papan').hidden = false;
        $('masuk').close();
        if (buka) toast('Sesi disambung. Tekan butang simpan sekali lagi.');
      } catch (x) {
        ralatMedan(pw, x.code === 'AUTH' ? 'Nama log masuk atau kata laluan salah.' : x.message);
        pw.select();
      }
    });
  }

  async function segar() {
    await sibuk($('btn-segar'), 'Memuatkan…', async () => {
      try {
        terima(await Auth.post('adminGetAll'));
        toast('Senarai dikemas kini');
      } catch (e) { gagal(e); }
    });
  }

  async function keluar() {
    if (!await sahkan({ tajuk: 'Log keluar?', teks: 'Akaun: ' + pengguna.nama + '. Anda perlu memasukkan kata laluan semula untuk membuka senarai ahli.', ya: 'Log keluar' })) return;
    const token = Auth.getToken();
    Auth.clearToken();
    ahli = []; buka = null;
    $('senarai').innerHTML = '';
    $('papan').hidden = true;
    mintaMasuk(cfg.MASJID_NAME);
    window.Api.apiPost('adminLogout', { token }).catch(() => { /* token luput sendiri dalam 4 jam */ });
  }

  function gagal(e) { if (e.code !== 'SESSION') toast(e.message, 'ralat'); }

  // ----- Senarai -----
  function padan(a, q, qDigit) {
    if (!q) return { a };
    if (a.nama.toLowerCase().includes(q)) return { a };
    if (qDigit.length >= 3 && (a.ic.includes(qDigit) || a.tel.includes(qDigit))) return { a };
    const t = a.tanggungan.find(x => x.nama.toLowerCase().includes(q) || (qDigit.length >= 3 && x.ic.includes(qDigit)));
    return t ? { a, t } : null;
  }

  function papar() {
    const kira = s => ahli.filter(a => a.status === s).length;
    $('tapis').innerHTML = [['', 'Semua', ahli.length]].concat(STATUS.map(([k, l]) => [k, l, kira(k)]))
      .map(([k, l, n]) => '<button type="button" data-status="' + k + '" aria-pressed="' + (k === tapisStatus) + '" class="' + (k ? kelasStatus(k) : '') + '"><strong>' + n + '</strong> ' + l + '</button>').join('');

    const q = $('cari').value.trim().toLowerCase();
    // Hanya anggap carian sebagai nombor kalau ia tidak mengandungi huruf
    const qDigit = /[a-z]/i.test(q) ? '' : digits(q);
    const z = $('tapis-zon').value;
    const hasil = ahli.filter(a => (!tapisStatus || a.status === tapisStatus) && (!z || a.zon === z))
      .map(a => padan(a, q, qDigit)).filter(Boolean);

    const ditapis = q || z || tapisStatus;
    $('kiraan').textContent = ditapis ? hasil.length + ' daripada ' + ahli.length + ' ahli' : '';
    $('senarai').innerHTML = hasil.length ? hasil.map(({ a, t }) =>
      '<li><button type="button" data-ic="' + escapeHtml(a.ic) + '" data-i="' + ahli.indexOf(a) + '">' +
      '<span class="s-nama">' + escapeHtml(a.nama) + (t ? '<small>Tanggungan: ' + escapeHtml(t.nama) + '</small>' : '') + '</span>' +
      '<span class="s-ic mono">' + paparIC(a.ic) + '</span>' +
      '<span class="s-tel mono">' + fmtTel(a.tel) + '</span>' +
      '<span class="s-zon">' + escapeHtml(a.zon) + '</span>' +
      '<span class="s-tang">' + (a.tanggungan.length ? a.tanggungan.length + ' tanggungan' : '') + '</span>' +
      '<span class="cop ' + kelasStatus(a.status) + '">' + escapeHtml(labelStatus(a.status)) + '</span>' + icon('kanan') +
      '</button></li>').join('')
      : '<li class="kosong">' + (ahli.length ? '<h2>Tiada padanan</h2><p>Cuba ejaan lain, atau <button type="button" class="pautan" id="btn-kosong">buang semua tapisan</button>.</p>'
        : '<h2>Belum ada ahli</h2><p>Pendaftaran daripada portal kariah akan muncul di sini.</p>') + '</li>';
  }

  // ----- Laci ahli -----
  const nilaiBorang = () => ({
    nama: $('e-nama').value.trim().replace(/\s+/g, ' ').toUpperCase(),
    ic: digits($('e-ic').value),
    tel: digits($('e-tel').value),
    zon: $('e-zon').value,
    alamat: $('e-alamat').value.trim(),
    status: (document.querySelector('input[name=status]:checked') || {}).value || '',
    catatan: $('e-catatan').value.trim()
  });
  const adaPerubahan = () => JSON.stringify(nilaiBorang()) !== asalBorang;

  function bukaLaci(a) {
    buka = a;
    tajukLaci();
    // Nilai sedia ada sentiasa dimasukkan sebagai pilihan supaya tidak bertukar senyap-senyap
    const zonPilih = zon.includes(a.zon) ? zon : [a.zon].concat(zon);
    $('e-zon').innerHTML = zonPilih.map(z => '<option value="' + escapeHtml(z) + '">' + escapeHtml(z || 'Tiada zon') + '</option>').join('');
    const st = STATUS.some(s => s[0] === a.status) ? STATUS : STATUS.concat([[a.status, a.status]]);
    $('e-status').innerHTML = st.map(([k, l]) => '<label class="' + kelasStatus(k) + '"><input type="radio" name="status" value="' + escapeHtml(k) + '"' + (k === a.status ? ' checked' : '') + '><span>' + escapeHtml(l) + '</span></label>').join('');
    $('e-nama').value = a.nama; $('e-ic').value = paparIC(a.ic); $('e-tel').value = fmtTel(a.tel);
    $('e-zon').value = a.zon; $('e-alamat').value = a.alamat; $('e-catatan').value = a.catatan;
    ['e-nama', 'e-ic', 'e-tel', 't-nama', 't-ic', 't-tel'].forEach(id => ralatMedan($(id), ''));
    $('formTang').reset();
    $('formAhli').querySelectorAll('input, select, textarea').forEach(x => { x.disabled = !bolehUbah(); });
    paparTanggungan();
    asalBorang = JSON.stringify(nilaiBorang());
    $('laci').showModal();
    $('laci').querySelector('.laci-isi').scrollTop = 0;
  }

  function tajukLaci() {
    $('laci-nama').textContent = buka.nama;
    $('laci-info').textContent = buka.tarikh
      ? 'Didaftarkan ' + new Date(buka.tarikh).toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    $('e-wa').hidden = buka.tel.length < 9;
    $('e-wa').href = waLink(buka.tel, 'Assalamualaikum ' + buka.nama + '. Kami daripada pihak khairat ' + cfg.MASJID_SHORT + '.');
  }

  async function tutupLaci() {
    const separuh = ['t-nama', 't-ic', 't-tel'].some(x => $(x).value.trim());
    if ((adaPerubahan() || separuh) && !await sahkan({
      tajuk: 'Tutup tanpa menyimpan?', teks: 'Perubahan yang belum disimpan akan hilang.', ya: 'Tutup tanpa simpan', bahaya: true
    })) return;
    $('laci').close();
  }

  async function simpan(e) {
    e.preventDefault();
    const n = nilaiBorang();
    if (!semakMedan([
      [$('e-nama'), n.nama.length < 3 ? 'Isi nama penuh.' : ''],
      // Rekod lama dengan IC tidak lengkap masih boleh disimpan jika IC tidak diubah
      [$('e-ic'), n.ic === buka.ic || icSah(n.ic) ? '' : 'No. IC perlu 12 digit yang sah.'],
      [$('e-tel'), n.tel && n.tel.length < 9 ? 'Nombor telefon tidak lengkap.' : '']
    ])) return;
    if (!adaPerubahan()) return $('laci').close();
    const sasaran = buka;
    await sibuk($('btn-simpan'), 'Menyimpan…', async () => {
      try {
        const r = await Auth.post('editAhli', Object.assign({ oldIc: sasaran.ic }, n));
        Object.assign(ahli.find(a => a.ic === sasaran.ic) || sasaran, r.ahli);
        papar();
        asalBorang = JSON.stringify(nilaiBorang());
        $('formTang').reset();
        $('laci').close();
        toast('Maklumat ' + r.ahli.nama + ' disimpan');
      } catch (x) {
        if (x.code === 'DUPLICATE') { ralatMedan($('e-ic'), x.message); $('e-ic').focus(); } else gagal(x);
      }
    });
  }

  // ----- Tanggungan -----
  function paparTanggungan() {
    $('t-kira').textContent = buka.tanggungan.length || '';
    $('t-senarai').innerHTML = buka.tanggungan.length ? buka.tanggungan.map((t, i) =>
      '<li><div><strong>' + escapeHtml(t.nama) + '</strong><span class="mono">' + (paparIC(t.ic) || 'Tiada IC') + (t.tel ? ', ' + fmtTel(t.tel) : '') + '</span></div>' +
      (bolehUbah() ? '<button type="button" class="btn-ikon" data-padam="' + i + '" aria-label="Padam ' + escapeHtml(t.nama) + '">' + icon('padam') + '</button>' : '') + '</li>').join('')
      : '<li class="nota">Tiada tanggungan didaftarkan.</li>';
  }

  function terimaTanggungan(ic, senarai) {
    const a = ahli.find(x => x.ic === ic);
    if (a) a.tanggungan = senarai;
    if (buka && buka.ic === ic) { buka.tanggungan = senarai; paparTanggungan(); }
    papar();
  }

  async function tambahTanggungan(e) {
    e.preventDefault();
    const nama = $('t-nama').value.trim(), ic = digits($('t-ic').value), tel = digits($('t-tel').value);
    if (!semakMedan([
      [$('t-nama'), nama.length < 3 ? 'Isi nama penuh.' : ''],
      [$('t-ic'), !icSah(ic) ? 'No. IC perlu 12 digit yang sah.' : ic === buka.ic ? 'Sama dengan No. IC ketua.' : ''],
      [$('t-tel'), tel && tel.length < 9 ? 'Nombor telefon tidak lengkap.' : '']
    ])) return;
    const icKetua = buka.ic;
    await sibuk($('btn-t-tambah'), 'Menambah…', async () => {
      try {
        const r = await Auth.post('addTanggunganAdmin', { icKetua, nama, ic, tel });
        $('formTang').reset();
        terimaTanggungan(icKetua, r.tanggungan);
        toast('Tanggungan ditambah');
      } catch (x) {
        if (x.code === 'DUPLICATE') ralatMedan($('t-ic'), x.message); else gagal(x);
      }
    });
  }

  async function padamTanggungan(btn) {
    const t = buka.tanggungan[+btn.dataset.padam], icKetua = buka.ic;
    if (!await sahkan({ tajuk: 'Padam tanggungan?', teks: t.nama + ' akan dibuang daripada senarai keluarga ini.', ya: 'Padam', bahaya: true })) return;
    btn.disabled = true;
    try {
      const r = await Auth.post('delTanggunganAdmin', { icKetua, icTang: t.ic, nama: t.nama });
      terimaTanggungan(icKetua, r.tanggungan);
      toast('Tanggungan dipadam');
    } catch (x) { btn.disabled = false; gagal(x); }
  }

  // ----- Zon -----
  async function tambahZon(e) {
    e.preventDefault();
    const el = $('z-nama');
    if (!semakMedan([[el, el.value.trim().length < 3 ? 'Isi nama zon.' : '']])) return;
    await sibuk($('btn-z'), 'Menambah…', async () => {
      try {
        const r = await Auth.post('addZon', { zonName: el.value });
        terima({ ahli, zon: r.zon });
        $('dialog-zon').close();
        toast('Zon ' + r.nama + ' ditambah');
      } catch (x) {
        if (x.code === 'SESSION') return;
        ralatMedan(el, x.message);
      }
    });
  }

  // ----- Mula -----
  applyConfig();
  attachMask($('e-ic'), fmtIC); attachMask($('t-ic'), fmtIC);
  attachMask($('e-tel'), fmtTel); attachMask($('t-tel'), fmtTel);

  window.addEventListener('session-expired', () =>
    mintaMasuk(buka ? 'Sesi tamat. Log masuk semula, perubahan anda masih ada.' : 'Sesi tamat. Sila log masuk semula.'));
  window.addEventListener('beforeunload', e => { if (buka && adaPerubahan()) e.preventDefault(); });

  $('formMasuk').addEventListener('submit', masuk);
  $('masuk').addEventListener('cancel', e => e.preventDefault());
  $('masuk').addEventListener('keydown', e => { if (e.key === 'Escape') e.preventDefault(); });
  $('btn-segar').addEventListener('click', segar);
  $('btn-keluar').addEventListener('click', keluar);
  $('btn-zon').addEventListener('click', () => { $('formZon').reset(); ralatMedan($('z-nama'), ''); $('dialog-zon').showModal(); });
  $('z-batal').addEventListener('click', () => $('dialog-zon').close());
  $('formZon').addEventListener('submit', tambahZon);

  $('cari').addEventListener('input', debounce(papar, 150));
  $('tapis-zon').addEventListener('change', papar);
  $('tapis').addEventListener('click', e => {
    const b = e.target.closest('[data-status]');
    if (!b) return;
    tapisStatus = b.dataset.status;
    papar();
    $('tapis').querySelector('[aria-pressed=true]').focus();
  });
  $('senarai').addEventListener('click', e => {
    if (e.target.closest('#btn-kosong')) {
      $('cari').value = ''; $('tapis-zon').value = ''; tapisStatus = '';
      return papar();
    }
    const b = e.target.closest('[data-i]');
    if (b) bukaLaci(ahli[+b.dataset.i]);
  });

  $('laci-tutup').addEventListener('click', tutupLaci);
  $('laci').addEventListener('cancel', e => { e.preventDefault(); tutupLaci(); });
  $('laci').addEventListener('click', e => { if (e.target === $('laci')) tutupLaci(); });
  $('laci').addEventListener('close', () => { buka = null; });
  $('formAhli').addEventListener('submit', simpan);
  $('formTang').addEventListener('submit', tambahTanggungan);
  $('t-senarai').addEventListener('click', e => {
    const b = e.target.closest('[data-padam]');
    if (b) padamTanggungan(b);
  });

  mula();
})();
