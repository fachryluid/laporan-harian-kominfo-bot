const { commandRegex } = require('../utils/commandRegex');
const { listMemories, renderMemories } = require('../utils/memory');

module.exports = (bot) => {
  bot.onText(commandRegex('memori'), async (msg) => {
    const { text, replyMarkup } = renderMemories(await listMemories(msg.from.id));
    await bot.sendMessage(msg.chat.id, text, { parse_mode: 'HTML', reply_markup: replyMarkup });
  });
};
