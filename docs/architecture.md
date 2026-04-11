# Arsitektur Sistem

```mermaid
flowchart TD
    U["Pengguna Telegram"] --> TG["Telegram Platform"]
    TG --> BOT["bot.js (Polling Bot)"]
    UWEB["Pengguna Web"] --> WEB["server.js (Express + EJS)"]

    subgraph BOOT["Bootstrap Bot"]
        B1["Init TelegramBot"] --> B2["waitForDb(): sequelize.authenticate retry"]
        B2 --> B3["runMigrations()"]
        B3 --> B4{"NODE_ENV === production?"}
        B4 -- "Tidak" --> B5["sequelize.sync()"]
        B4 -- "Ya" --> B6["skip sync"]
        B5 --> B7["registerCommands()"]
        B6 --> B7
        B7 --> B8["bind handlers: onMessage + onCallback"]
    end

    BOT --> BOOT

    subgraph CMD["Command Layer (/commands/*.command.js)"]
        C1["/start, /commands"] --> C2["Kirim info bantuan"]
        C3["/profil"] --> C4["Read user_profiles"]
        C5["/ubahnama /ubahnip /ubahjabatan /ubahunit"] --> C6["Upsert user_profiles"]
        C7["/hapuslaporanterakhir"] --> C8["Cari latest report + tampilkan konfirmasi inline"]
        C9["/unduh [Bulan Tahun]"] --> C10["Generate Excel + kirim dokumen"]
    end

    TG --> CMD
    CMD --> DB

    subgraph MSG["Alur Laporan Baru (handlers/onMessage.js)"]
        M1["Terima text/caption"] --> M2{"Foto tanpa caption?"}
        M2 -- "Ya" --> M3["Tolak + minta caption"]
        M2 -- "Tidak" --> M4{"Pesan kosong / command?"}
        M4 -- "Ya" --> M5["Abaikan"]
        M4 -- "Tidak" --> M6["Cek typo command (suggestion)"]
        M6 --> M7["Ambil user_profiles"]
        M7 --> M8{"Profil lengkap?"}
        M8 -- "Tidak" --> M9["Minta lengkapi profil"]
        M8 -- "Ya" --> M10["Kirim loading message"]
        M10 --> AI
        AI --> M11["cleanDeskripsiAI()"]
        M11 --> M12{"Ada foto?"}
        M12 -- "Ya" --> M13["getFile() + downloadFile() ke /uploads"]
        M12 -- "Tidak" --> M14["Lewati download"]
        M13 --> M15["Upsert pending_reports"]
        M14 --> M15
        M15 --> M16["Edit loading message jadi preview + inline buttons"]
    end

    TG --> MSG
    MSG --> DB
    MSG --> FS

    subgraph CB["Alur Callback (handlers/onCallback.js)"]
        Q1["callback_query"] --> Q2{"Namespace callback"}

        Q2 -- "laporan:*" --> L1["Load pending_reports by user_id"]
        L1 --> L2{"Action?"}

        L2 -- "simpan / simpan_asli" --> L3["Transaction + row lock pending"]
        L3 --> L4["Insert reports (AI atau asli)"]
        L4 --> L5["Delete pending_reports"]
        L5 --> L6["Disable keyboard + kirim sukses"]

        L2 -- "ulang" --> L7["Call AI ulang dari raw"]
        L7 --> L8["Update pending_reports (deskripsi_ai, retry_count, duration_ms)"]
        L8 --> L9["Edit preview message"]

        L2 -- "batal" --> L10["Delete pending_reports"]
        L10 --> L11["Hapus file foto (jika ada)"]
        L11 --> L12["Disable keyboard + kirim batal"]

        Q2 -- "hapus:confirm:<id>" --> H1["Validasi report milik user"]
        H1 --> H2["Delete reports row"]
        H2 --> H3["Edit pesan konfirmasi jadi sukses"]

        Q2 -- "hapus:cancel" --> H4["Batalkan penghapusan"]
    end

    TG --> CB
    CB --> DB
    CB --> FS

    subgraph EX["Ekspor Excel (/unduh)"]
        E1["Parse periode (default bulan berjalan)"] --> E2["Query reports + user_profiles"]
        E2 --> E3{"Data ada?"}
        E3 -- "Tidak" --> E4["Kirim 'tidak ada laporan'"]
        E3 -- "Ya" --> E5["Buat workbook: sheet Laporan + Detail"]
        E5 --> E6["Simpan file sementara .xlsx"]
        E6 --> E7["sendDocument ke Telegram"]
        E7 --> E8["Hapus file sementara (finally)"]
    end

    C10 --> EX
    EX --> DB
    EX --> FS

    subgraph AI["AI Service (utils/perbaikiDeskripsi.js)"]
        A1{"GEMINI_API_KEY tersedia?"}
        A1 -- "Ya" --> A2["Gemini API (@google/genai)"]
        A2 --> A3{"Berhasil?"}
        A3 -- "Ya" --> A6["Return deskripsi + durasi"]
        A3 -- "Tidak" --> A4["Fallback API lokal"]
        A1 -- "Tidak" --> A4["API lokal https://api-chat.buolkab.go.id/v1/chat"]
        A4 --> A5{"Berhasil?"}
        A5 -- "Ya" --> A6
        A5 -- "Tidak" --> A7["Return teks asli"]
    end

    subgraph WEBFLOW["Web Landing (server.js)"]
        W1["GET /"] --> W2["getLatestGitTag()"]
        W2 --> W3["Render views/index.ejs"]
        W4["Static /uploads /assets /src"]
        W5["Unknown route"] --> W6["Redirect /"]
    end

    WEB --> WEBFLOW
    WEBFLOW --> FS

    DB[("MySQL via Sequelize\nreports\nuser_profiles\npending_reports\nschema_migrations")]
FS[("File Storage\n/uploads\n(temp .xlsx)")]
```

## Flowchart SOP Penggunaan Aplikasi (Pegawai Diskominfo Buol)

```mermaid
flowchart TD
    A["Mulai Hari Kerja"] --> B["Buka Telegram dan akses Bot Laporan Harian"]
    B --> C{"Sudah pernah pakai bot?"}

    C -- "Belum" --> D["Ketik /start lalu /commands"]
    D --> E["Lengkapi profil:\n/ubahnama\n/ubahnip\n/ubahjabatan\n/ubahunit"]
    C -- "Sudah" --> F["Cek profil dengan /profil"]
    E --> G{"Profil sudah lengkap?"}
    F --> G
    G -- "Belum" --> E
    G -- "Sudah" --> H["Kirim laporan kegiatan:\n1) teks biasa, atau\n2) foto + caption"]

    H --> I{"Foto tanpa caption?"}
    I -- "Ya" --> J["Perbaiki: kirim ulang foto dengan caption"]
    J --> H
    I -- "Tidak" --> K["Tunggu hasil perbaikan deskripsi AI"]

    K --> L["Bot menampilkan preview + tombol aksi"]
    L --> M{"Pilih aksi"}

    M -- "Simpan" --> N["Simpan deskripsi AI sebagai laporan resmi"]
    M -- "Asli" --> O["Simpan deskripsi asli tanpa AI"]
    M -- "Ulangi" --> P["Minta AI memperbaiki ulang deskripsi"]
    P --> L
    M -- "Batal" --> Q["Batalkan laporan (tidak disimpan)"]

    N --> R["Laporan tersimpan di sistem"]
    O --> R
    Q --> S["Selesai untuk laporan tersebut"]

    R --> T{"Perlu koreksi laporan terakhir?"}
    T -- "Ya" --> U["Ketik /hapuslaporanterakhir"]
    U --> V{"Konfirmasi hapus?"}
    V -- "Ya" --> W["Laporan terakhir dihapus"]
    V -- "Tidak" --> X["Penghapusan dibatalkan"]
    T -- "Tidak" --> Y{"Perlu rekap bulanan?"}
    W --> Y
    X --> Y

    Y -- "Ya" --> Z["Ketik /unduh atau /unduh <Bulan Tahun>"]
    Z --> AA["Terima file Excel dan arsipkan sesuai SOP internal"]
    Y -- "Tidak" --> AB["Lanjut aktivitas kerja berikutnya"]
    AA --> AC["Selesai"]
    AB --> AC
    S --> AC
```
