const db = require('../models');
const moment = require('moment');
require('moment/locale/id');

moment.locale('id');

module.exports = (bot) => {
  bot.onText(/\/hapuslaporanterakhir/, async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;

    const latestReport = await db.Laporan.findOne({
      where: { user_id: userId },
      order: [['createdAt', 'DESC']],
    });

    if (!latestReport) {
      await bot.sendMessage(chatId, '📭 Anda belum memiliki laporan yang bisa dihapus.');
      return;
    }

    const waktu = moment(latestReport.createdAt).format('dddd, DD MMMM YYYY HH:mm');
    const deskripsi = latestReport.deskripsi.length > 100
      ? `${latestReport.deskripsi.slice(0, 100)}...`
      : latestReport.deskripsi;

    const callbackData = `hapus:confirm:${latestReport.id}`;

    const message = `⚠️ Apakah Anda yakin ingin menghapus laporan terakhir berikut?\n\n🗓️ *Waktu:* _${waktu}_\n📝 *Deskripsi:* _${deskripsi}_`;

    await bot.sendMessage(chatId, message, {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [[
          { text: '✅ Ya, hapus', callback_data: callbackData },
          { text: '❌ Batal', callback_data: 'hapus:cancel' },
        ]],
      },
    });
  });
};

