# Alur Bot Telegram

## 1) User Kirim Laporan
Sumber:
- `handlers/onMessage.js`

Langkah:
1. Bot menerima `msg.text` atau `msg.caption`.
2. Chat grup diabaikan. Album, lampiran selain 1 foto/video, file > 20 MB, atau media tanpa caption -> ditolak.
3. Jika user mengetik command tanpa `/` -> kirim saran command (misal `start` -> `/start`).
4. Bot ambil profil user dari `user_profiles`.
5. Jika salah satu profil wajib kosong (`nama`, `nip`, `jabatan`, `unit_kerja`) -> proses berhenti.
Jika `user_profiles.ai_enabled` bernilai false, laporan langsung disimpan ke `reports` dan langkah 6-12 dilewati.
6. Bot panggil AI dengan profil dan memori pengguna (`user_memories`). Jika AI menilai teks belum jelas, laporan ditolak.
7. Hasil AI dinormalisasi.
8. Jika ada foto/video:
9. Bot ambil file path dari Telegram API.
10. Bot unduh ke folder `uploads/`.
11. Draft (dengan `draft_id` dan waktu pesan) disimpan ke `pending_reports`; draf lama digantikan.
    Jika semua AI gagal, `deskripsi_ai` kosong dan teks asli yang ditawarkan.
12. Bot edit message loading menjadi preview + tombol aksi.

## 2) User Menekan Tombol Callback
Sumber:
- `handlers/onCallback.js`

Namespace callback:
- `laporan:simpan:<draft_id>`
- `laporan:simpan_asli:<draft_id>`
- `laporan:ulang:<draft_id>`
- `laporan:batal:<draft_id>`
- `hapus:confirm:<id>`
- `hapus:cancel`
- `hapus:ask:<id>`
- `ubah:ask:<id>`
- `setting:ai:on|off`
- `memori:del:<id>`
- `memori:clear`
- `memori:keep`

### Flow `laporan:simpan` / `laporan:simpan_asli`
1. Ambil pending by `user_id`.
2. Dalam transaksi:
3. Lock baris pending.
4. Insert ke `reports` (AI atau original sesuai aksi; `createdAt` = waktu pesan dikirim).
5. Hapus baris pending.
6. Nonaktifkan keyboard.
7. Kirim notifikasi sukses.

### Flow `laporan:ulang`
1. Ambil pending.
2. Panggil AI ulang dengan input `raw`.
3. Update `deskripsi_ai`, `retry_count`, `duration_ms` pada pending.
4. Edit preview message.

### Flow `laporan:batal`
1. Hapus pending.
2. Jika ada file foto/video, hapus dari `uploads`.
3. Nonaktifkan keyboard.
4. Kirim notifikasi batal.

### Flow `hapus:confirm:<id>`
1. Validasi laporan milik user yang menekan tombol.
2. Hapus laporan beserta file foto/videonya.
3. Edit pesan konfirmasi menjadi status sukses.

## 3) Ekspor Laporan (`/unduh`)
Sumber:
- `commands/unduh.command.js`

Langkah:
1. Parse argumen bulan/tahun (opsional).
2. Ambil data laporan user dalam rentang bulan.
3. Generate workbook Excel:
4. Sheet `Laporan` (rekap per tanggal dan sesi jam kerja).
5. Sheet `Detail` (deskripsi asli, AI, hyperlink foto).
6. Simpan ke file temp unik.
7. Kirim dokumen ke user.
8. Hapus file temp di `finally`.

