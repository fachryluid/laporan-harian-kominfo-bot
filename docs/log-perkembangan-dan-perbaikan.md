# Log Perkembangan dan Perbaikan Sistem

Dokumen ini merangkum history development aplikasi dari tahap paling awal sampai tahap terbaru, tanpa menyebutkan tanggal kalender.

## Sumber Ringkasan
1. `CHANGELOG.md`
2. Struktur fitur saat ini di kode aplikasi (`bot.js`, `handlers`, `commands`, `utils`, `models`)

## Urutan Perkembangan (Lama -> Terbaru)

## Tahap 1 - Fondasi Aplikasi (v1.0.0)
### Laporan Perkembangan
1. Inisialisasi proyek bot Telegram dan web server Express.
2. Penambahan dukungan Docker untuk layanan bot, web, dan database.
3. Penyediaan landing page awal dengan elemen SEO dasar.

### Perbaikan Sistem
1. Belum berfokus pada bugfix besar; tahap ini berorientasi pembentukan baseline sistem.

## Tahap 2 - Penyempurnaan Web Dasar (v1.0.1-v1.0.3)
### Laporan Perkembangan
1. Integrasi EJS view engine dengan penampilan versi aplikasi.
2. Integrasi Tailwind CSS melalui pipeline build CLI.
3. Penyajian static asset dari direktori `src/`.

### Perbaikan Sistem
1. Perbaikan responsivitas layout pada halaman web agar lebih stabil di berbagai ukuran layar.

## Tahap 3 - Awal Integrasi AI Laporan (v1.1.0)
### Laporan Perkembangan
1. Penambahan perbaikan deskripsi laporan berbasis AI.
2. Penambahan inline action untuk proses laporan (`Save`, `Retry`, `Cancel`).
3. Penambahan retry flow dan indikator percobaan.
4. Penambahan validasi wajib caption saat kirim foto.
5. Pemisahan penyimpanan deskripsi asli (`deskripsi`) dan hasil AI (`deskripsi_ai`).

### Perbaikan Sistem
1. Sanitasi teks hasil AI agar output lebih bersih dan konsisten.
2. Refactor modul command help untuk struktur kode yang lebih modular.

## Tahap 4 - Maturasi Workflow dan Data Model (v1.2.0)
### Laporan Perkembangan
1. Implementasi asisten laporan AI yang lebih kontekstual (menggunakan profil jabatan dan unit kerja).
2. Penambahan fallback provider AI (Gemini -> API lokal) untuk menjaga ketersediaan layanan.
3. Penguatan alur interaktif laporan:
   - Simpan versi AI
   - Simpan versi asli
   - Ulangi perbaikan AI
   - Batalkan laporan
4. Penambahan manajemen profil pegawai:
   - `/profil`
   - `/ubahnama`
   - `/ubahnip`
   - `/ubahjabatan`
   - `/ubahunit`
5. Penambahan validasi kelengkapan profil sebelum proses AI.
6. Penguatan ekspor `/unduh`:
   - Pengelompokan laporan per tanggal dan sesi jam kerja
   - Sheet `Detail` berisi deskripsi asli, deskripsi AI, dan tautan foto
7. Penambahan server static untuk akses file upload pada tautan laporan.

### Perbaikan Sistem
1. Refactor pemuatan command menjadi dinamis (`commandLoader`) untuk memudahkan pemeliharaan.
2. Perbaikan konflik callback pada fitur hapus laporan terakhir.
3. Penyesuaian locale Indonesia untuk format tanggal ekspor.
4. Penyesuaian skema database agar mendukung dual description (asli + AI).

## Tahap 5 - Penyempurnaan Presentasi Landing Page (v1.2.1)
### Laporan Perkembangan
1. Penggantian ilustrasi statis menjadi video demo dinamis pada landing page.
2. Penguatan presentasi visual agar lebih informatif bagi pengguna baru.

### Perbaikan Sistem
1. Perbaikan autoplay dan aspek rasio video agar pemutaran stabil.
2. Penyesuaian styling mockup agar tampilan lebih proporsional.

## Ringkasan Arah Evolusi Sistem
1. Sistem berkembang dari baseline bot+web sederhana menuju workflow operasional yang lebih matang untuk kebutuhan ASN.
2. Fokus perubahan berpindah dari infrastruktur dasar ke kualitas data laporan, pengalaman pengguna, dan reliabilitas proses AI.
3. Perbaikan terbaru cenderung menyasar stabilitas UX dan keterbacaan output laporan, bukan hanya penambahan fitur baru.
