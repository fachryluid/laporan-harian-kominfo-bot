# AI Agent Context & Handoff

Dokumen ini ditujukan untuk AI agent berikutnya agar bisa lanjut kerja tanpa eksplorasi ulang dari nol.

## Snapshot Perilaku Sistem (Saat Ini)
- Pending state laporan tidak lagi in-memory.
- State sementara disimpan ke tabel `pending_reports`.
- Callback query sudah disatukan di satu dispatcher (`handlers/onCallback.js`).
- Parsing unknown command mendukung format `/command@BotUsername`.
- Profil wajib lengkap (nama, NIP, jabatan, unit kerja) sebelum submit laporan diproses AI.
- Input profil dinormalisasi dari karakter `<` `>` melalui `utils/normalizeProfileInput.js`.
- Output AI dinormalisasi whitespace/punctuation via `cleanDeskripsiAI`.
- AI prompt sudah dituning agar tidak berlebihan dan tetap relevan dengan jabatan/unit kerja.

## Kontrak Penting yang Jangan Dipecah
- Callback data namespace:
- `laporan:simpan`
- `laporan:simpan_asli`
- `laporan:ulang`
- `laporan:batal`
- `hapus:confirm:<id>`
- `hapus:cancel`

- `pending_reports.user_id` berfungsi sebagai primary key state per user.
- Simpan final laporan harus idempotent:
- gunakan transaksi + lock row pending sebelum create report dan delete pending.

- Production schema policy:
- migration dulu.
- jangan pakai `sync({ alter: true })` di production.

## Titik Rawan yang Perlu Diperhatikan
- Encoding string pada beberapa file lama menunjukkan karakter mojibake di terminal Windows.
- Saat memperbarui copy/teks user-facing, cek hasil render Markdown Telegram.
- `commands/unduh.command.js` cukup panjang dan kompleks.
- Jika refactor, utamakan snapshot test output workbook agar tidak regress layout.

## Checklist Sebelum Mengubah Flow Bot
1. Apakah perubahan mengubah callback_data lama?
2. Apakah perubahan tetap menjaga idempotensi saat tombol ditekan berkali-kali?
3. Apakah pending file/foto dibersihkan saat batal/gagal?
4. Apakah fallback AI tetap jalan saat Gemini gagal?
5. Apakah profil mandatory tetap enforce sebelum submit?

## Saran Pengembangan Selanjutnya
- Tambah test otomatis untuk:
- validasi command profil.
- state machine callback.
- export excel (minimal smoke test).

- Tambah retry policy yang lebih terstruktur untuk network call AI.
- Tambah health endpoint + metrics counter sederhana untuk observability.

