# Arsitektur Sistem

## Gambaran Umum
Sistem terdiri dari 3 komponen utama:
- Bot Telegram (`bot.js`) untuk menerima laporan dan interaksi user.
- Web server (`server.js`) untuk landing page dan static file (`/uploads`, `/assets`, `/src`).
- MySQL sebagai penyimpanan data utama (via Sequelize).

## Komponen Inti
- `bot.js`
- Inisialisasi Telegram polling.
- Tunggu DB siap (`waitForDb`).
- Jalankan migration (`runMigrations`).
- Jalankan `sequelize.sync()` hanya di non-production.
- Registrasi command dinamis dari folder `commands/`.
- Registrasi handler global:
- `onMessage` untuk pesan masuk.
- `onCallback` untuk callback inline button.

- `server.js`
- Serve halaman EJS `views/index.ejs`.
- Serve static:
- `/uploads` untuk foto laporan.
- `/assets` untuk aset landing page.
- `/src` untuk CSS.

- `handlers/onMessage.js`
- Validasi input pesan/foto.
- Cek profil wajib lengkap (`nama`, `nip`, `jabatan`, `unit_kerja`).
- Panggil AI (`perbaikiDeskripsi`), normalisasi output (`cleanDeskripsiAI`).
- Simpan draft ke `pending_reports`.
- Tampilkan hasil dengan inline button.

- `handlers/onCallback.js`
- Dispatcher tunggal callback berdasarkan namespace:
- `laporan:*` untuk flow simpan/ulang/batal.
- `hapus:*` untuk flow hapus laporan terakhir.
- Gunakan transaksi saat simpan final untuk mencegah race/double-submit.

## Database Schema
Tabel utama:
- `reports`
- `user_id`, `username`, `deskripsi`, `deskripsi_ai`, `foto`, timestamps.

- `user_profiles`
- `user_id` (PK), `nama`, `nip`, `jabatan`, `unit_kerja`, timestamps.

- `pending_reports`
- `user_id` (PK), `chat_id`, `message_id`, `username`, `raw`, `deskripsi_ai`,
  `file_name`, `retry_count`, `duration_ms`, `created_at`, `updated_at`.
- Menyimpan state sementara sebelum user menekan tombol konfirmasi.

- `schema_migrations`
- Menyimpan migration yang sudah dieksekusi.

## Migration Strategy
- Migration versioned ada di `db/migrations`.
- Runner kustom di `db/migrate.js`:
- memastikan tabel `schema_migrations`,
- mengeksekusi file migration berurutan,
- skip migration yang sudah pernah dijalankan.

## Integrasi AI
Provider berurutan:
- Gemini (`@google/genai`) jika `GEMINI_API_KEY` tersedia.
- Fallback ke API lokal (`https://api-chat.buolkab.go.id/v1/chat`).

Prinsip prompt:
- Bahasa formal pemerintahan.
- Tidak mengarang detail.
- Selaras jabatan/unit kerja.
- Satu kalimat proporsional.

## Observability
`utils/logger.js` menghasilkan log JSON ringan:
- `event`
- `user_id`
- `action`
- `status`
- `duration_ms`
- `error` (opsional)

