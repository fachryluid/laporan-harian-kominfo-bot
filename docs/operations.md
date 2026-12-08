# Operasional & Deploy

## Prasyarat
- Node.js 22
- MySQL 8
- Telegram bot token aktif

## Environment Variables
Minimal yang dibutuhkan:
- `TELEGRAM_BOT_TOKEN`
- `DB_HOST`
- `DB_NAME`
- `DB_USERNAME`
- `DB_PASSWORD`

Tambahan:
- `GEMINI_API_KEY` (opsional)
- `GEMINI_MODELS` (opsional, default `gemini-3.1-flash-lite,gemini-2.5-flash-lite`)
- `MONITORING_USER_IDS` (ID Telegram petugas `/monitoring`, pisahkan dengan koma)
- `MYSQL_ROOT_PASSWORD` (opsional untuk container MySQL, default `DB_PASSWORD`)
- Variabel CI `SSH_KNOWN_HOSTS` (output `ssh-keyscan`) untuk verifikasi host saat deploy
- `STORAGE_URL` (default `http://localhost:3000/uploads`)
- `PORT` (default `3000`)
- `STORAGE_DRIVER` (`local` atau `s3`) dan `S3_*`, lihat bagian migrasi S3
- `REQUIRE_APPROVAL` (`true` = pengguna baru harus disetujui admin)
- `ADMIN_API_TOKEN`, `ADMIN_API_ALLOWED_IPS`, `TRUST_PROXY`, lihat [API Integrasi](./api.md)
- `NODE_ENV` (`development` atau `production`)

## Menjalankan Lokal
1. Install dependency:
```bash
npm install
```
2. Jalankan migration:
```bash
npm run migrate
```
3. Jalankan mode development (bot + web):
```bash
npm run dev
```

## Script Penting
- `npm run start:bot` -> jalankan bot saja.
- `npm run start:server` -> jalankan web server saja.
- `npm run migrate` -> jalankan migration versioned.
- `npm run sync` -> migration + sync model (dev).
- `npm run alter` -> migration + alter schema (non-production only).
- `npm run docker:compose` -> compose development.
- `npm run docker:compose:prod` -> compose production.

## Docker Compose
File utama:
- `docker-compose.yml`:
- service `bot` (build target `builder`)
- service `db` (MySQL + healthcheck)

File production:
- `docker-compose.prod.yml`:
- service `web`
- service `bot`
- mount `uploads` + timezone

File override development:
- `docker-compose.override.yml`:
- gabungkan bot+web di satu container untuk workflow local watch/sync.

## CI/CD
- Pipeline GitLab di `.gitlab-ci.yml`.
- Deploy via SSH ke host target.
- Alur deploy:
- `git fetch`
- `git checkout <ref>`
- `git pull`
- `docker compose up --build -d`

## Rilis & Deploy
Langkah rilis versi, backup, deploy, verifikasi, dan rollback ada di [README](../README.md#rilis-versi--deploy).

## Troubleshooting Cepat
- Bot tidak start karena DB belum siap:
- pastikan host/port DB benar.
- lihat log retry `DB belum siap (percobaan x/y)`.

- Ekspor Excel gagal:
- cek `STORAGE_URL`.
- pastikan folder `uploads` writable.

- AI fallback terus:
- cek `GEMINI_API_KEY`.
- jika kosong atau invalid, sistem otomatis pakai API lokal.

## Migrasi Lampiran ke S3
Database hanya menyimpan nama file, jadi tidak ada perubahan data. Tautan `STORAGE_URL` (termasuk di Excel lama) tetap berlaku karena `web` meneruskan file dari bucket.

1. Buat bucket **privat** dan kredensial yang hanya boleh `GetObject`, `PutObject`, `DeleteObject` pada bucket tersebut (tambahkan `ListBucket` agar file yang tidak ada terbaca 404, bukan 403).
2. Isi `STORAGE_DRIVER=s3` dan variabel `S3_*` di `.env`.
3. Bangun image, lalu cek dan salin file lama sebelum layanan diganti:
```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml build
docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm bot npm run storage:migrate -- --dry-run
docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm bot npm run storage:migrate
```
4. Deploy (`up -d`), lalu jalankan `storage:migrate` sekali lagi untuk file yang masuk selama proses.
5. Uji: kirim laporan berfoto, buka tautannya, lalu hapus.
6. Setelah yakin dan sudah dibackup, folder `uploads/` lama boleh dikosongkan.

Kembali ke `local` hanya aman selama belum ada file baru yang tersimpan di S3 saja.
