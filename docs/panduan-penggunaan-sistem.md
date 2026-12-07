# Panduan Penggunaan Sistem
## Bot Laporan Harian Diskominfo Kabupaten Buol

Dokumen ini disusun sebagai panduan praktis bagi pegawai dalam menggunakan sistem Bot Laporan Harian melalui Telegram.

---

## 1. Tujuan Panduan
1. Memberikan langkah penggunaan sistem secara sederhana dan jelas.
2. Menyamakan tata cara input laporan harian antar pegawai.
3. Membantu pegawai melakukan koreksi dan rekap laporan secara mandiri.

## 2. Sasaran Pengguna
1. Pegawai Diskominfo Kabupaten Buol.
2. Admin internal yang mendampingi penggunaan bot.

## 3. Kanal Akses Sistem
1. Aplikasi Telegram.
2. Akun bot resmi: `@LaporanHarianKominfoBot`.

## 4. Persiapan Awal
1. Pastikan Telegram sudah terpasang dan login.
2. Buka bot `@LaporanHarianKominfoBot`.
3. Ketik `/start`.
4. Lihat daftar perintah dengan `/commands`.
5. Cek profil dengan `/profil`.

## 5. Melengkapi Profil (Wajib)
Sebelum mengirim laporan, lengkapi data berikut:
1. Nama: `/ubahnama <nama lengkap>`
2. NIP: `/ubahnip <nomor NIP>`
3. Jabatan: `/ubahjabatan <jabatan>`
4. Unit Kerja: `/ubahunit <unit kerja>`

Contoh:
```text
/ubahnama Budi Santoso
/ubahnip 198909092020121001
/ubahjabatan Pranata Komputer Ahli Pertama
/ubahunit Dinas Komunikasi, Informatika, Statistik dan Persandian
```

### Memori AI (opsional)
Anda dapat menyesuaikan hasil perbaikan AI:
1. `/gaya <preferensi>`: cara kalimat ditulis, misalnya `/gaya Buat kalimat singkat` (maksimal 5).
2. `/ingat <informasi>`: tupoksi, aplikasi, atau singkatan, misalnya `/ingat SIMPEG aplikasi kepegawaian yang saya kelola` (maksimal 10).
3. `/memori`: melihat dan menghapus memori.
4. `/lupakan semua`: mengosongkan semua memori.

Memori dikirim ke layanan AI, jadi jangan menulis data rahasia atau data pribadi. Memori tidak dipakai untuk menambah kegiatan yang tidak Anda tulis.

### Mematikan AI (opsional)
Ketik `/setting` lalu tekan **Matikan AI** jika ingin memakai kalimat sendiri. Laporan langsung tersimpan tanpa konfirmasi.

### Mengubah atau menghapus laporan
1. Tekan tombol **Edit** atau **Hapus** pada pesan laporan tersimpan.
2. Atau gunakan `/editlaporanterakhir` dan `/hapuslaporanterakhir`.
3. Saat mengedit, balas (reply) pesan bot dengan deskripsi baru, atau ketik `/editlaporanterakhir <deskripsi baru>`.

## 6. Cara Mengirim Laporan Harian
Laporan bisa dikirim dengan dua cara:
1. Teks biasa.
2. Satu foto atau satu video (maksimal 20 MB) disertai caption.

Catatan penting:
1. Jika mengirim foto/video tanpa caption, laporan akan ditolak sistem.
2. Mengirim beberapa foto/video sekaligus (album) atau sebagai file juga ditolak.
3. Jika AI sedang tidak tersedia, teks asli Anda tetap bisa disimpan.
4. Isi laporan harus berdasarkan kegiatan nyata yang dilakukan.

## 7. Proses Konfirmasi Laporan
Setelah laporan dikirim, bot akan menampilkan preview deskripsi dan tombol aksi:
1. **Simpan**: simpan deskripsi hasil perbaikan AI.
2. **Asli**: simpan deskripsi asli yang Anda tulis.
3. **Ulangi**: minta AI memperbaiki deskripsi lagi.
4. **Batal**: batalkan laporan (tidak disimpan).

Rekomendasi penggunaan:
1. Pilih **Simpan** jika hasil AI sudah sesuai.
2. Pilih **Asli** jika redaksi awal Anda sudah final.
3. Pilih **Ulangi** jika hasil AI belum sesuai konteks pekerjaan.

## 8. Menghapus Laporan Terakhir
Jika terjadi kesalahan input:
1. Ketik `/hapuslaporanterakhir`.
2. Periksa ringkasan laporan yang akan dihapus.
3. Pilih konfirmasi penghapusan jika benar.

## 9. Mengunduh Rekap Laporan
1. Rekap bulan berjalan: `/unduh`
2. Rekap bulan tertentu: `/unduh <Bulan Tahun>`

Contoh:
```text
/unduh
/unduh Maret 2026
```

Output:
1. File Excel dikirim langsung oleh bot.
2. Simpan file tersebut untuk arsip unit kerja.

## 10. Daftar Perintah Utama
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

## 11. Troubleshooting Singkat
1. **Bot tidak merespons**
   - Periksa koneksi internet.
   - Tutup dan buka kembali Telegram.
   - Kirim ulang perintah.
2. **Perintah ditolak**
   - Pastikan format perintah benar.
   - Lihat contoh di `/commands`.
3. **Foto tidak diproses**
   - Pastikan foto memiliki caption.
4. **Hasil AI kurang sesuai**
   - Gunakan tombol **Ulangi** atau pilih **Asli**.
5. **Tidak bisa unduh laporan**
   - Pastikan data laporan pada periode tersebut tersedia.

## 12. Etika dan Keamanan Penggunaan
1. Jangan membagikan akses akun Telegram kepada pihak lain.
2. Jangan mengirim data yang tidak terkait pekerjaan.
3. Pastikan konten laporan sopan, faktual, dan dapat dipertanggungjawabkan.
4. Lakukan pengecekan singkat sebelum menekan tombol **Simpan** atau **Asli**.

## 13. Checklist Harian Pegawai
1. Profil sudah lengkap.
2. Laporan hari ini sudah dikirim.
3. Preview sudah diverifikasi sebelum disimpan.
4. Jika ada salah input, sudah dikoreksi.
5. Rekap diunduh sesuai kebutuhan.

## 14. Kontak Bantuan Internal
Jika terdapat kendala teknis berulang, hubungi:
1. Admin Sistem Bidang E-Government Diskominfo Kabupaten Buol.
2. Kanal bantuan internal sesuai ketentuan instansi.

---

Dokumen ini dapat diperbarui sewaktu-waktu sesuai penyempurnaan aplikasi dan kebijakan internal.
