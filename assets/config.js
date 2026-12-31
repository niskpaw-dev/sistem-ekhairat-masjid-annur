/**
 * config.js: semua nilai yang mungkin perlu diubah.
 * Nama, logo dan nombor WhatsApp dimasukkan ke halaman secara automatik.
 */
window.AppConfig = Object.freeze({
  WEB_APP_URL: "https://script.google.com/macros/s/AKfycbx206kzi8vYAiIpNXtSGEoF1kZJA7amxYGpGg6l9deX7bPiVruT2TgMSdow0jOGpXta/exec",

  WHATSAPP_NO: "60126801752",

  MASJID_NAME:  "Masjid Annur Kanchong Tengah",
  MASJID_SHORT: "Masjid Annur",
  MASJID_LOKASI: "Kanchong Tengah",   // baris kedua di header portal

  // Logo penuh (log masuk, kaki halaman) dan simbol sahaja (header, supaya jelas pada saiz kecil).
  // Kalau gambar gagal dimuatkan, tanda mihrab emas dipaparkan sebagai ganti.
  LOGO_URL:        "assets/logo.png",
  LOGO_SIMBOL_URL: "assets/logo-simbol.png",

  TOKEN_STORAGE_KEY: "khairat_admin_token",
  TIMEOUT_MS: 30000,      // had menunggu pelayan
  SLOW_NOTICE_MS: 4000    // selepas ini, beritahu pengguna pelayan sedang dihidupkan
});
