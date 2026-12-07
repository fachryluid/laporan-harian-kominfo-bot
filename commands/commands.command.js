const { commandRegex } = require('../utils/commandRegex');
module.exports = (bot) => {
  bot.onText(commandRegex('commands'), async (msg) => {
    bot.sendMessage(
      msg.chat.id,
      `
📋 *Perintah yang tersedia:*

📥 *Laporan*
• /unduh - Unduh laporan untuk bulan ini.
• /unduh [Bulan Tahun] - Unduh laporan bulan tertentu. Contoh: \`/unduh Juni 2025\`.
• /editlaporanterakhir - Ubah deskripsi laporan terakhir.
• /hapuslaporanterakhir - Hapus laporan terakhir yang kamu kirim.
• /monitoring [Bulan Tahun] - (Khusus petugas) Unduh statistik pemanfaatan sistem.

👤 *Profil*
• /profil - Lihat data profilmu (nama, NIP, jabatan, unit kerja).
• /ubahnama <nama> - Ubah nama profilmu. Contoh: \`/ubahnama Siti Aminah\`.
• /ubahnip <NIP> - Ubah nomor NIP. Contoh: \`/ubahnip 198909092020121001\`.
• /ubahjabatan <jabatan> - Ubah jabatan. Contoh: \`/ubahjabatan Pranata Komputer Ahli Pertama\`.
• /ubahunit <unit kerja> - Ubah unit kerja. Contoh: \`/ubahunit Dinas Komunikasi, Informatika, Statistik Dan Persandian\`.

⚙️ *Pengaturan*
• /setting - Aktifkan atau matikan perbaikan AI.

🧠 *Memori AI*
• /gaya <preferensi> - Atur gaya penulisan. Contoh: \`/gaya Buat kalimat singkat\`.
• /ingat <informasi> - Simpan tupoksi, aplikasi, atau singkatan. Contoh: \`/ingat SIMPEG aplikasi kepegawaian yang saya kelola\`.
• /memori - Lihat dan hapus memori.
• /lupakan semua - Kosongkan semua memori.

💡 *Tips*
- Perbarui profil agar AI dapat memperbaiki deskripsi laporan dengan lebih baik.
      `,
      { parse_mode: 'Markdown' },
    );
  });
};
