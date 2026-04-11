# Draf Standar Operasional Prosedur (SOP)
## Penggunaan Aplikasi Bot Laporan Harian Diskominfo Kabupaten Buol

**Nomor Dokumen**: `[Diisi sesuai tata naskah dinas]`  
**Tanggal Terbit**: `[Diisi]`  
**Revisi**: `00 (Draft Awal)`  
**Unit Penanggung Jawab**: `Bidang E-Government, Dinas Komunikasi, Informatika, Statistik dan Persandian Kabupaten Buol`

---

## 1. Tujuan
Menetapkan tata cara baku penggunaan aplikasi Bot Laporan Harian berbasis Telegram untuk:
1. Menjamin ketertiban administrasi laporan kegiatan harian pegawai.
2. Menyeragamkan proses pencatatan, koreksi, dan rekap laporan.
3. Memastikan ketersediaan data laporan yang akurat dan dapat dipertanggungjawabkan.

## 2. Ruang Lingkup
SOP ini berlaku bagi seluruh pegawai yang menggunakan Bot Laporan Harian Diskominfo Kabupaten Buol, meliputi:
1. Pengisian profil pegawai.
2. Pengiriman laporan harian.
3. Konfirmasi hasil perbaikan deskripsi oleh AI.
4. Koreksi atau hapus laporan terakhir.
5. Pengunduhan rekap laporan dalam format Excel.

## 3. Referensi
1. Ketentuan internal administrasi kinerja pegawai di lingkungan Diskominfo Kabupaten Buol.
2. Pedoman pengelolaan arsip dokumen kerja pada unit masing-masing.

## 4. Definisi
1. **Bot Laporan Harian**: aplikasi berbasis Telegram untuk input dan pengelolaan laporan kegiatan harian pegawai.
2. **Deskripsi AI**: hasil perbaikan redaksi kegiatan oleh sistem AI berdasarkan input pegawai.
3. **Laporan Asli**: deskripsi kegiatan sebagaimana ditulis langsung oleh pegawai tanpa perbaikan AI.
4. **Rekap Laporan**: dokumen Excel hasil unduhan periode tertentu.

## 5. Pihak Terkait dan Tanggung Jawab
1. **Pegawai Pengguna**
   - Mengisi dan memperbarui profil.
   - Mengirim laporan harian secara benar dan tepat waktu.
   - Memilih aksi simpan, asli, ulangi, atau batal sesuai kebutuhan.
   - Menjaga kerahasiaan akun Telegram masing-masing.
2. **Admin atau Pengelola Aplikasi (Bidang E-Government)**
   - Menjaga ketersediaan layanan bot.
   - Menangani kendala teknis yang dilaporkan pengguna.
   - Melakukan pemeliharaan sistem secara berkala.
3. **Atasan Langsung atau Pejabat Penilai (sesuai ketentuan unit)**
   - Memanfaatkan output rekap sebagai bahan verifikasi administrasi kinerja.

## 6. Sarana dan Prasarana
1. Perangkat pegawai (ponsel atau desktop) dengan akses Telegram.
2. Akun Telegram aktif.
3. Akses internet yang memadai.
4. Akses bot resmi: `@LaporanHarianKominfoBot`.

## 7. Ketentuan Umum
1. Setiap laporan harus menggambarkan kegiatan nyata yang dilaksanakan.
2. Jika mengirim foto, wajib menyertakan caption deskripsi kegiatan.
3. Profil pegawai wajib lengkap agar hasil deskripsi AI optimal:
   - Nama
   - NIP
   - Jabatan
   - Unit Kerja
4. Pengguna bertanggung jawab atas kebenaran materi laporan yang disimpan.

## 8. Prosedur Operasional

### 8.1 Persiapan Awal
1. Buka Telegram dan akses bot.
2. Ketik `/start` (untuk pengguna baru) dan `/commands` bila memerlukan daftar perintah.
3. Cek profil dengan `/profil`.
4. Jika belum lengkap, lakukan pembaruan:
   - `/ubahnama <nama lengkap>`
   - `/ubahnip <nomor NIP>`
   - `/ubahjabatan <jabatan>`
   - `/ubahunit <unit kerja>`

### 8.2 Pengiriman Laporan Harian
1. Kirim laporan dalam salah satu bentuk:
   - Teks biasa, atau
   - Foto disertai caption.
2. Jika foto dikirim tanpa caption, lengkapi caption lalu kirim ulang.
3. Sistem menampilkan preview deskripsi beserta tombol aksi.

### 8.3 Penetapan Hasil Laporan
1. Pilih **Simpan** untuk menyimpan deskripsi hasil perbaikan AI.
2. Pilih **Asli** untuk menyimpan deskripsi asli dari pengguna.
3. Pilih **Ulangi** jika ingin AI memperbaiki deskripsi kembali.
4. Pilih **Batal** jika laporan tidak jadi disimpan.

### 8.4 Koreksi Laporan Terakhir
1. Jika diperlukan koreksi, ketik `/hapuslaporanterakhir`.
2. Periksa ringkasan laporan yang akan dihapus.
3. Pilih konfirmasi penghapusan jika sesuai.

### 8.5 Rekap dan Pengarsipan
1. Untuk rekap bulan berjalan, ketik `/unduh`.
2. Untuk rekap bulan tertentu, ketik `/unduh <Bulan Tahun>`.  
   Contoh: `/unduh Juni 2025`.
3. Unduh file Excel yang dikirim bot.
4. Arsipkan file rekap sesuai ketentuan unit kerja.

### 8.6 Flowchart SOP
```mermaid
flowchart TD
    A["Mulai hari kerja"] --> B["Buka bot Telegram"]
    B --> C["Pastikan profil lengkap:\n/profil lalu /ubahnama /ubahnip /ubahjabatan /ubahunit bila perlu"]
    C --> D["Kirim laporan:\nTeks biasa atau Foto + caption"]

    D --> E{"Input valid?"}
    E -- "Tidak (mis. foto tanpa caption)" --> D
    E -- "Ya" --> F["Terima preview deskripsi + tombol aksi"]

    F --> G{"Pilih aksi"}
    G -- "Simpan / Asli" --> H["Laporan tersimpan"]
    G -- "Ulangi" --> F
    G -- "Batal" --> I["Laporan dibatalkan"]

    H --> J{"Perlu koreksi?"}
    J -- "Ya" --> K["/hapuslaporanterakhir lalu konfirmasi"]
    J -- "Tidak" --> L{"Perlu rekap?"}
    K --> L

    L -- "Ya" --> M["/unduh atau /unduh <Bulan Tahun>"]
    M --> N["Terima file Excel untuk arsip"]
    L -- "Tidak" --> O["Lanjut aktivitas kerja"]

    I --> P["Selesai"]
    N --> P
    O --> P
```

## 9. Standar Waktu Layanan (Estimasi)
1. Pembaruan profil: +/- 1 menit.
2. Proses preview deskripsi laporan: +/- 5-30 detik (tergantung jaringan dan layanan AI).
3. Unduh rekap laporan: +/- 10-60 detik (tergantung jumlah data).

## 10. Output Dokumen
1. Data laporan tersimpan pada sistem.
2. Rekap laporan dalam format `.xlsx` untuk kebutuhan administrasi dan evaluasi.

## 11. Pengendalian dan Evaluasi
1. Pengguna melakukan pengecekan ringkas sebelum memilih tombol **Simpan** atau **Asli**.
2. Admin melakukan monitoring berkala terhadap:
   - Ketersediaan layanan bot.
   - Keluhan atau insiden pengguna.
   - Konsistensi data laporan.
3. Evaluasi SOP dilakukan minimal 1 kali dalam 1 tahun atau saat terdapat perubahan proses bisnis atau aplikasi.

## 12. Penanganan Kondisi Khusus
1. **Bot tidak merespons**
   - Periksa koneksi internet.
   - Ulangi pengiriman pesan.
   - Laporkan ke Admin jika gangguan berlanjut.
2. **Perintah ditolak karena format salah**
   - Ikuti format perintah sesuai petunjuk `/commands`.
3. **Hasil AI kurang sesuai**
   - Gunakan tombol **Ulangi** atau pilih **Asli** sesuai kebutuhan.
4. **Laporan salah tersimpan**
   - Gunakan `/hapuslaporanterakhir` sesegera mungkin.

## 13. Indikator Kepatuhan SOP
1. Persentase pegawai yang profilnya lengkap.
2. Persentase laporan harian yang terkirim tepat waktu.
3. Persentase rekap bulanan yang berhasil diunduh dan diarsipkan.
4. Jumlah insiden teknis per periode pelaporan.

---

## Lampiran A. Checklist Singkat Pegawai
1. Profil sudah lengkap (`/profil`).
2. Laporan harian sudah dikirim (teks atau foto+caption).
3. Preview sudah dicek sebelum simpan.
4. Jika perlu, koreksi sudah dilakukan (`/hapuslaporanterakhir`).
5. Rekap periode sudah diunduh (`/unduh`).

## Lampiran B. Daftar Perintah Utama
1. `/start`
2. `/commands`
3. `/profil`
4. `/ubahnama <nama>`
5. `/ubahnip <nip>`
6. `/ubahjabatan <jabatan>`
7. `/ubahunit <unit kerja>`
8. `/hapuslaporanterakhir`
9. `/unduh`
10. `/unduh <Bulan Tahun>`

