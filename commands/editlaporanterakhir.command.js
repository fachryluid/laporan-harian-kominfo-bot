const { commandRegex } = require('../utils/commandRegex');
const { findLatestReport, sendEditPrompt, editReport } = require('../utils/reports');

module.exports = (bot) => {
  bot.onText(commandRegex('editlaporanterakhir'), async (msg, match) => {
    const report = await findLatestReport(msg.from.id);

    if (!report) {
      await bot.sendMessage(msg.chat.id, '📭 Anda belum memiliki laporan yang bisa diedit.');
      return;
    }

    if (!match[1]) {
      await sendEditPrompt(bot, msg.chat.id, report);
      return;
    }

    const { text, replyMarkup } = await editReport(msg.from.id, report.id, match[1]);
    await bot.sendMessage(msg.chat.id, text, { parse_mode: 'HTML', reply_markup: replyMarkup });
  });
};
