/** Tampilan menu /setting. Tombol membawa nilai tujuan agar klik ganda tidak membalik pilihan. */
function renderSettings(aiEnabled) {
  const text = '⚙️ <b>Pengaturan</b>\n\n'
    + `🤖 Perbaikan AI: <b>${aiEnabled ? 'AKTIF' : 'NONAKTIF'}</b>\n`
    + (aiEnabled
      ? '<i>Deskripsi dirapikan AI dan Anda konfirmasi sebelum disimpan.</i>'
      : '<i>Kalimat Anda langsung disimpan apa adanya, tanpa konfirmasi.</i>');

  const button = aiEnabled
    ? { text: 'Matikan AI', callback_data: 'setting:ai:off' }
    : { text: 'Aktifkan AI', callback_data: 'setting:ai:on' };

  return { text, replyMarkup: { inline_keyboard: [[button]] } };
}

// Profil lama atau belum ada dianggap AI aktif.
const isAiEnabled = (profile) => profile?.ai_enabled !== false;

module.exports = { renderSettings, isAiEnabled };
