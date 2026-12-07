const db = require('../models');
const { commandRegex } = require('../utils/commandRegex');
const { renderSettings, isAiEnabled } = require('../utils/settings');

module.exports = (bot) => {
  bot.onText(commandRegex('setting'), async (msg) => {
    const profile = await db.UserProfile.findByPk(msg.from.id);
    const { text, replyMarkup } = renderSettings(isAiEnabled(profile));
    await bot.sendMessage(msg.chat.id, text, { parse_mode: 'HTML', reply_markup: replyMarkup });
  });
};
