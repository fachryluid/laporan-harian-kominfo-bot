# Laporan Harian Kominfo Bot

Bot Telegram untuk pencatatan laporan harian ASN dengan dukungan AI (perbaikan deskripsi), penyimpanan MySQL, dan ekspor Excel.

## Fitur Utama
- Input laporan via Telegram (teks biasa, atau 1 foto/video + caption, maks. 20 MB).
- Bot hanya melayani chat pribadi.
- Validasi profil wajib lengkap sebelum proses AI (nama, NIP, jabatan, unit kerja).
- Perbaikan deskripsi dengan AI:
- Urutan: `gemini-3.1-flash-lite` -> `gemini-2.5-flash-lite` (`GEMINI_API_KEY`, bisa diubah lewat `GEMINI_MODELS`).
- Fallback API lokal (`https://api-chat.buolkab.go.id/v1/chat`).
- Jika semua AI gagal, teks asli pengguna tetap bisa disimpan.
- Draft laporan sementara disimpan durable di tabel `pending_reports`.
- Konfirmasi user via inline button:
- Simpan versi AI.
- Simpan versi asli.
- Ulangi proses AI.
- Batal laporan.
- Hapus laporan terakhir dengan konfirmasi
- Ekspor Excel bulanan (`/unduh`) dengan 2 sheet:
- `Laporan` (rekap utama)
- `Detail` (deskripsi asli, deskripsi AI, link foto/video)
- Landing page web sederhana (Express + EJS + Tailwind CSS output statis)

## Stack
- Node.js 22
- Express 5
- node-telegram-bot-api
- Sequelize + MySQL
- ExcelJS
- @google/genai
- Docker + Docker Compose

## Struktur Direktori
```text
.
|-- bot.js
|-- server.js
|-- commands/
|-- handlers/
|-- models/
|-- utils/
|-- db/
|   |-- migrate.js
|   `-- migrations/
|-- views/
|-- src/
`-- docker-compose*.yml
```

## Konfigurasi Environment
Buat file `.env` dengan variabel berikut:

```env
TELEGRAM_BOT_TOKEN=
GEMINI_API_KEY=
GEMINI_MODELS=gemini-3.1-flash-lite,gemini-2.5-flash-lite
MONITORING_USER_IDS=
DB_HOST=
DB_NAME=
DB_USERNAME=
DB_PASSWORD=
STORAGE_URL=http://localhost:3000/uploads
PORT=3000
NODE_ENV=development
```

Contoh lengkap ada di `.env.example`.

Catatan:
- `MONITORING_USER_IDS` berisi ID Telegram petugas `/monitoring` (pisahkan dengan koma). Jika kosong, tidak ada yang bisa memakainya.
- `GEMINI_API_KEY` opsional. Jika kosong, sistem langsung pakai fallback API lokal.
- `STORAGE_URL` dipakai untuk hyperlink foto pada sheet `Detail` saat ekspor Excel.

## Menjalankan Lokal (Tanpa Docker)
```bash
npm install
npm run migrate
npm run dev
```

Alternatif jalankan terpisah:
```bash
npm run start:bot
npm run start:server
```

## Menjalankan dengan Docker
Development:
```bash
npm run docker:compose
```

Production compose:
```bash
npm run docker:compose:prod
```

## Tes & Lint
```bash
npm test
npm run lint
```

## Database & Migration
Script tersedia:
- `npm run migrate` -> jalankan migration versioned
- `npm run sync` -> migration + `sequelize.sync()` (dev)
- `npm run alter` -> migration + `sequelize.sync({ alter: true })` (non-production only)

Kebijakan runtime:
- `bot.js` selalu menjalankan migration saat startup.
- `sequelize.sync()` hanya dijalankan otomatis jika `NODE_ENV !== production`.

## Rilis Versi & Deploy

### Nomor versi
Versi di landing page diambil dari **git tag terakhir** (`git describe --tags --abbrev=0`); tanpa tag tampil `v1.0.0`. Kolom `version` di `package.json` tidak dipakai.

| Jenis perubahan | Contoh |
|---|---|
| Perbaikan bug | `v1.3.0` -> `v1.3.1` |
| Fitur baru | `v1.3.1` -> `v1.4.0` |
| Tidak kompatibel dengan versi lama | `v1.4.0` -> `v2.0.0` |

### Remote
| Remote | Alamat | Efek push |
|---|---|---|
| `gitlab` | `git.buolkab.go.id/diskominfo/laporanharian-bot` | push ke `main` atau tag `v*` **menjalankan deploy production** |
| `origin` | GitHub | tidak men-deploy |

Nama remote di atas berlaku di komputer developer. Di server, hasil clone dari GitLab bernama `origin`.

### 1. Siapkan rilis (komputer developer)
```bash
git switch main
git pull gitlab main
npm ci
npm run lint
npm test
```
Catat perubahan di `CHANGELOG.md`. Jika ada variabel `.env` baru (lihat `.env.example`), isi dulu di server. Jika ada migration baru di `db/migrations/`, backup database server sebelum deploy (langkah 3).

### 2. Commit, tag, dan push
Ganti `v1.3.0` dengan versi yang dirilis.
```bash
git add -A
git commit -m "chore: release v1.3.0"
git tag -a v1.3.0 -m "Release v1.3.0"
git push -o ci.skip gitlab v1.3.0   # kirim tag tanpa menjalankan pipeline
git push gitlab main                # menjalankan pipeline: lint, tes, deploy
git push origin main v1.3.0         # cadangan di GitHub
```
- Tag dikirim lebih dulu agar sudah ada saat server membangun image.
- Jangan memakai `git push gitlab --tags`: tag lama bisa ikut men-deploy versi lama.

### 3. Backup database (di server)
```bash
mkdir -p ~/backups
cd ~/laporan-harian-kominfo-bot
sudo docker exec laporan_mysql sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --databases laporan_harian_kominfo_bot' > ~/backups/db_$(date +%F_%H%M%S).sql
ls -lh ~/backups
```
Pastikan file terbaru tidak berukuran 0. Simpan backup di luar folder project: isinya data pegawai.

### 4. Deploy
**Otomatis (GitLab CI).** Berjalan setelah push ke `main`; pantau di menu Pipelines. Syaratnya:
- variabel CI `SSH_TARGET` (`user@ip`), `SSH_PORT`, `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS` mengarah ke server yang benar;
- folder project bernama `laporan-harian-kominfo-bot` di home user tersebut;
- user tersebut bisa menjalankan `docker` tanpa `sudo` dan `git pull` tanpa mengetik password.

**Manual.** Dipakai bila syarat di atas belum terpenuhi atau pipeline gagal di tahap deploy.
```bash
cd ~/laporan-harian-kominfo-bot
git status                     # harus bersih
git switch main
git pull --ff-only origin main
git fetch origin --tags
sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d
```
`--build` wajib: kode dan nomor versi disalin ke image saat dibangun. Migration database dijalankan otomatis saat `bot` start.

### 5. Verifikasi
```bash
git describe --tags --abbrev=0
sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml logs --tail=100 bot web
```
- Log `bot` memuat `Bot Telegram siap menerima pesan` tanpa error.
- Landing page menampilkan versi baru.
- Kirim satu laporan berfoto ke bot, buka tautannya, lalu hapus.

### 6. Kembali ke versi sebelumnya
```bash
cd ~/laporan-harian-kominfo-bot
git switch --detach v1.2.2      # tag versi yang dituju
sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d
```
- Perubahan struktur database tidak ikut dibatalkan. Pulihkan backup hanya bila perlu, karena laporan yang masuk setelah backup akan hilang.
- Setelah masalah diperbaiki, kembali dengan `git switch main` lalu deploy ulang.
- Push berikutnya ke `main` akan men-deploy kode terbaru lagi.

## Daftar Command Bot
- `/start`
- `/commands`
- `/profil`
- `/ubahnama <nama>`
- `/ubahnip <nip>`
- `/ubahjabatan <jabatan>`
- `/ubahunit <unit kerja>`
- `/gaya <preferensi>` (maks. 5 butir, 150 karakter)
- `/ingat <konteks kerja>` (maks. 10 butir, 300 karakter)
- `/memori`
- `/lupakan semua`
- `/setting` (aktif/nonaktifkan AI; jika nonaktif laporan langsung tersimpan)
- `/editlaporanterakhir [deskripsi baru]`
- `/hapuslaporanterakhir`
- `/unduh`
- `/unduh <Bulan Tahun>` (contoh: `/unduh Juni 2025`)
- `/monitoring [Bulan Tahun]` (khusus petugas)

## Dokumentasi Lanjutan
- [Docs Index](./docs/README.md)
- [Arsitektur](./docs/architecture.md)
- [API Integrasi](./docs/api.md)
- [Alur Bot](./docs/bot-flow.md)
- [Operasional & Deploy](./docs/operations.md)
- [AI Agent Context](./docs/ai-agent-context.md)
