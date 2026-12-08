# Arsitektur Sistem

Dokumen ini menjelaskan arsitektur aplikasi secara bertahap agar mudah dibaca oleh tim pengembang, operator, dan reviewer teknis.

## 1. Ringkasan Arsitektur
Aplikasi terdiri dari dua runtime utama:
1. `bot.js` sebagai layanan Telegram Bot untuk input, validasi, dan penyimpanan laporan.
2. `server.js` sebagai layanan web untuk landing page dan penyajian static file.

Penyimpanan data utama menggunakan MySQL melalui Sequelize, dengan penyimpanan berkas lokal untuk foto dan file Excel sementara.

```mermaid
flowchart LR
    U1["Pegawai (Telegram)"] --> TG["Telegram Platform"]
    TG --> BOT["Telegram Bot Service (bot.js)"]

    U2["Pengunjung Web"] --> WEB["Web Service (server.js)"]

    BOT --> DB[("MySQL\nreports\nuser_profiles\npending_reports\nschema_migrations")]
    BOT --> FS[("Local Storage\n/uploads\n(temp .xlsx)")]
    WEB --> FS
```

## 2. Lifecycle Startup Bot
Saat service bot dijalankan, sistem melakukan inisialisasi berurutan untuk memastikan database siap dan command terdaftar sebelum menerima trafik pengguna.

```mermaid
flowchart TD
    A["Start bot.js"] --> B["Init Telegram polling"]
    B --> C["waitForDb(): authenticate + retry"]
    C --> D["runMigrations()"]
    D --> E{"NODE_ENV == production?"}
    E -- "No" --> F["sequelize.sync()"]
    E -- "Yes" --> G["skip sync"]
    F --> H["registerCommands()"]
    G --> H
    H --> I["Bind onMessage + onCallback handlers"]
    I --> J["Bot ready"]
```

Catatan:
1. Migration selalu dijalankan pada startup bot.
2. `sequelize.sync()` hanya dijalankan otomatis di non-production.
3. Unknown command ditangani dengan notifikasi command tidak dikenali.

## 3. Alur Laporan Harian (Message Flow)
Alur ini menangani pesan non-command dari pengguna, termasuk validasi profil, pemrosesan AI, dan penyimpanan draft ke `pending_reports`.

```mermaid
flowchart TD
    M1["Terima pesan/caption"] --> M2{"Photo tanpa caption?"}
    M2 -- "Ya" --> M3["Tolak input"]
    M2 -- "Tidak" --> M4{"Pesan kosong atau command?"}
    M4 -- "Ya" --> M5["Abaikan"]
    M4 -- "Tidak" --> M6["Cek saran command"]
    M6 --> M7["Ambil user_profiles"]
    M7 --> M8{"Profil lengkap?"}
    M8 -- "Tidak" --> M9["Minta lengkapi profil"]
    M8 -- "Ya" --> M10["Kirim loading message"]
    M10 --> M11["Perbaiki deskripsi via AI"]
    M11 --> M12["Normalisasi hasil AI"]
    M12 --> M13{"Ada foto/video?"}
    M13 -- "Ya" --> M14["Unduh file ke /uploads"]
    M13 -- "Tidak" --> M15["Lewati unduh file"]
    M14 --> M16["Upsert pending_reports"]
    M15 --> M16
    M16 --> M17["Edit pesan jadi preview + inline actions"]
```

Output dari alur ini:
1. Draft laporan tersimpan durable di `pending_reports`.
2. Pengguna mendapatkan preview deskripsi dan tombol aksi: `Simpan`, `Asli`, `Ulangi`, `Batal`.

## 4. Alur Callback dan Finalisasi Data
Semua tombol inline diproses melalui satu dispatcher (`onCallback.js`) berdasarkan namespace callback.

```mermaid
flowchart TD
    C1["callback_query"] --> C2{"Namespace"}

    C2 -- "laporan:*" --> L1["Load pending by user_id"]
    L1 --> L2{"Action"}

    L2 -- "simpan/simpan_asli" --> L3["DB transaction + row lock"]
    L3 --> L4["Insert ke reports"]
    L4 --> L5["Delete pending_reports"]
    L5 --> L6["Disable keyboard + notif sukses"]

    L2 -- "ulang" --> L7["Generate ulang deskripsi AI"]
    L7 --> L8["Update pending_reports"]
    L8 --> L9["Refresh preview message"]

    L2 -- "batal" --> L10["Delete pending_reports"]
    L10 --> L11["Hapus file foto lokal jika ada"]
    L11 --> L12["Disable keyboard + notif batal"]

    C2 -- "hapus:*" --> H1{"Action"}
    H1 -- "confirm" --> H2["Validasi report milik user"]
    H2 --> H3["Delete report"]
    H3 --> H4["Edit pesan konfirmasi"]
    H1 -- "cancel" --> H5["Batalkan penghapusan"]
```

Catatan kontrol konkurensi:
1. Finalisasi `simpan/simpan_asli` memakai transaction dan lock row untuk mencegah double-process.
2. Pending report memakai `user_id` sebagai primary key, sehingga satu user hanya punya satu draft aktif.

## 5. Alur Ekspor Laporan (`/unduh`)
Command `/unduh` menghasilkan workbook Excel dengan dua sheet (`Laporan` dan `Detail`) lalu mengirimkannya ke pengguna.

```mermaid
flowchart TD
    E1["Terima command /unduh"] --> E2["Parse periode (default bulan berjalan)"]
    E2 --> E3["Query reports + user_profiles"]
    E3 --> E4{"Data ditemukan?"}
    E4 -- "Tidak" --> E5["Kirim notifikasi tidak ada laporan"]
    E4 -- "Ya" --> E6["Bangun workbook Excel"]
    E6 --> E7["Tulis file sementara .xlsx"]
    E7 --> E8["sendDocument ke Telegram"]
    E8 --> E9["Hapus file sementara (finally)"]
```

Karakteristik output:
1. Sheet `Laporan`: rekap kegiatan harian.
2. Sheet `Detail`: tanggal, jam, deskripsi asli, deskripsi AI, hyperlink foto (`STORAGE_URL`).

## 6. Integrasi AI dan Fallback Strategy
Pemrosesan deskripsi menggunakan fallback berjenjang untuk menjaga ketersediaan layanan.

```mermaid
flowchart TD
    A1{"GEMINI_API_KEY tersedia?"}
    A1 -- "Ya" --> A2["gemini-3.1-flash-lite"]
    A2 --> A3{"Sukses?"}
    A3 -- "Ya" --> A7["Return hasil Gemini"]
    A3 -- "Tidak" --> A9["gemini-2.5-flash-lite"]
    A9 --> A10{"Sukses?"}
    A10 -- "Ya" --> A7
    A10 -- "Tidak" --> A4["Call API lokal"]
    A1 -- "Tidak" --> A4
    A4 --> A5{"Sukses?"}
    A5 -- "Ya" --> A8["Return hasil API lokal"]
    A5 -- "Tidak" --> A6["Return teks asli"]
```

Prinsip prompt:
1. Bahasa Indonesia baku administrasi pemerintahan.
2. Tidak menambah fakta fiktif.
3. Menyesuaikan konteks jabatan dan unit kerja.

## 7. Model Data Logis
Diagram berikut menggambarkan entitas inti yang dipakai saat runtime.

```mermaid
erDiagram
    USER_PROFILES {
      BIGINT user_id PK
      STRING nama
      STRING nip
      STRING jabatan
      STRING unit_kerja
      DATETIME createdAt
      DATETIME updatedAt
    }

    REPORTS {
      BIGINT id PK
      BIGINT user_id
      STRING username
      TEXT deskripsi
      TEXT deskripsi_ai
      STRING foto
      DATETIME createdAt
      DATETIME updatedAt
    }

    PENDING_REPORTS {
      BIGINT user_id PK
      BIGINT chat_id
      BIGINT message_id
      STRING username
      TEXT raw
      TEXT deskripsi_ai
      STRING file_name
      INT retry_count
      INT duration_ms
      DATETIME created_at
      DATETIME updated_at
    }

    SCHEMA_MIGRATIONS {
      STRING id PK
      DATETIME run_at
    }

    USER_PROFILES ||--o{ REPORTS : "owns"
    USER_PROFILES ||--|| PENDING_REPORTS : "has active draft"
```

## 8. Komponen Web Service
Web service bersifat ringan, difokuskan untuk landing page publik dan static file hosting.

```mermaid
flowchart TD
    W1["HTTP Request"] --> W2{"Path?"}
    W2 -- "/" --> W3["getLatestGitTag()"]
    W3 --> W4["Render views/index.ejs"]
    W2 -- "/uploads, /assets, /src" --> W5["Serve static files"]
    W2 -- "lainnya" --> W6["Redirect ke /"]
```

## 9. Observability dan Error Handling
Observability dilakukan melalui log JSON ringan (`utils/logger.js`) pada event penting:
1. `ai_process`
2. `pending_report`
3. `laporan_save`
4. `laporan_retry`
5. `laporan_cancel`
6. `laporan_delete`
7. `laporan_export`
8. `polling_error`, `uncaught_exception`, `unhandled_rejection`

Setiap log dapat memuat `event`, `user_id`, `action`, `status`, `duration_ms`, dan `error`.

## 10. Batasan Arsitektur Saat Ini
1. Storage file default lokal (`/uploads`); S3 tersedia lewat `STORAGE_DRIVER=s3` (lihat `operations.md`).
2. Bot menggunakan mode polling, belum webhook.
3. Belum ada queue asynchronous untuk proses AI/ekspor skala besar.
4. Belum ada dashboard observability terpusat (masih berbasis stdout JSON log).
