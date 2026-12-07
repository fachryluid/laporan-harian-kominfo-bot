const { logEvent } = require('./logger');

/**
 * Membungkus bot.onText: command hanya dilayani di chat pribadi (data NIP/laporan
 * tidak boleh terkirim ke grup), dan error handler dilaporkan ke pengguna.
 */
function guardCommands(bot) {
  const onText = bot.onText.bind(bot);

  bot.onText = (regex, handler) => onText(regex, async (msg, match) => {
    if (msg.chat.type !== 'private') return;
    try {
      await handler(msg, match);
    } catch (err) {
      logEvent({
        event: 'command',
        userId: msg.from?.id,
        action: String(regex),
        status: 'error',
        error: err.message,
      });
      await bot.sendMessage(msg.chat.id, '❌ Terjadi kesalahan. Silakan coba lagi.').catch(() => {});
    }
  });

  return bot;
}

module.exports = { guardCommands };
