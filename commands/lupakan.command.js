const { commandRegex } = require('../utils/commandRegex');

module.exports = (bot) => {
  bot.onText(commandRegex('lupakan'), async (msg, match) => {
    if (match[1]?.toLowerCase() !== 'semua') {
      await bot.sendMessage(msg.chat.id, 'Untuk menghapus satu butir gunakan /memori. Untuk mengosongkan semuanya ketik /lupakan semua');
      return;
    }

    await bot.sendMessage(msg.chat.id, '⚠️ Hapus SEMUA memori Anda?', {
      reply_markup: {
        inline_keyboard: [[
          { text: '✅ Ya, hapus', callback_data: 'memori:clear' },
          { text: '❌ Batal', callback_data: 'memori:keep' },
        ]],
      },
    });
  });
};
