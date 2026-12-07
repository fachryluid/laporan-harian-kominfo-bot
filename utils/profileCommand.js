const db = require('../models');
const { commandRegex } = require('./commandRegex');
const { escapeHtml } = require('./helpers');
const { normalizeProfileInput } = require('./normalizeProfileInput');

function registerProfileCommand(bot, {
  command, field, label, maxLength, hint, example, normalize, validate,
}) {
  bot.onText(commandRegex(command), async (msg, match) => {
    const reply = (text) => bot.sendMessage(msg.chat.id, text, { parse_mode: 'HTML' });

    let value = normalizeProfileInput(match[1]);
    if (!value) {
      await reply(`⚠️ Format salah. Gunakan: <code>/${command} ${escapeHtml(hint)}</code>\n\nContoh: <code>/${command} ${escapeHtml(example)}</code>`);
      return;
    }

    if (normalize) value = normalize(value);

    const error = validate?.(value)
      || (value.length > maxLength ? `${label} maksimal ${maxLength} karakter.` : null);
    if (error) {
      await reply(`⚠️ ${error}`);
      return;
    }

    await db.UserProfile.upsert({ user_id: msg.from.id, [field]: value });
    await reply(`✅ ${label} berhasil diperbarui menjadi <b>${escapeHtml(value)}</b>`);
  });
}

module.exports = { registerProfileCommand };
