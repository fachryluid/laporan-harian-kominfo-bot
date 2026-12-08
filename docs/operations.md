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

## Runbook Deploy Manual (VPS)
Gunakan langkah ini jika deploy dilakukan manual (tanpa CD).

```bash
cd laporan-harian-kominfo-bot

# 0) pastikan working tree bersih
git status

# 1) update source
git fetch --all --tags --prune
git checkout $DEPLOY_REF
git pull --ff-only origin $DEPLOY_REF

# 2) backup DB (disarankan sebelum perubahan schema)
mkdir -p backups
docker exec laporan_mysql sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --databases laporan_harian_kominfo_bot' > backups/db_$(date +%F_%H%M%S).sql

# 3) validasi compose gabungan
docker compose -f docker-compose.yml -f docker-compose.prod.yml config > /dev/null

# 4) deploy
docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d --remove-orphans

# 5) verifikasi cepat
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs --tail=200 bot web

# 6) cleanup image lama
docker image prune -f
```

Catatan:
- Jika `$DEPLOY_REF` adalah tag, langkah `git pull` dapat dilewati.
- `bot` akan menjalankan migration saat startup.
- Pastikan file `.env` production sudah terisi benar sebelum `up`.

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
