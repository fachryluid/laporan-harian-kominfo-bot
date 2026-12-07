const { commandRegex } = require('../utils/commandRegex');
const { findLatestReport, sendDeleteConfirmation } = require('../utils/reports');

module.exports = (bot) => {
  bot.onText(commandRegex('hapuslaporanterakhir'), async (msg) => {
    const report = await findLatestReport(msg.from.id);

    if (!report) {
      await bot.sendMessage(msg.chat.id, '📭 Anda belum memiliki laporan yang bisa dihapus.');
      return;
    }

    await sendDeleteConfirmation(bot, msg.chat.id, report);
  });
};
