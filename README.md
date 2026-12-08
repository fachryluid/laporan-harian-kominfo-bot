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
