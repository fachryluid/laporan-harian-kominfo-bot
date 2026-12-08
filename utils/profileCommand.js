const db = require('../models');
const { commandRegex } = require('./commandRegex');
const { escapeHtml } = require('./helpers');
const { normalizeProfileInput } = require('./normalizeProfileInput');
const { PROFILE_FIELDS, cleanProfileValue } = require('./profileFields');

/**
 * @param {object} options
 * @param {() => Promise<string>} [options.help] tambahan teks pada petunjuk format (HTML)
 * @param {(value: string) => Promise<{value?: string, error?: string}>} [options.resolve]
 *   pemeriksaan lanjutan; `error` berupa HTML
 */
function registerProfileCommand(bot, {
  command, field, hint, example, help, resolve,
}) {
  bot.onText(commandRegex(command), async (msg, match) => {
    const reply = (text) => bot.sendMessage(msg.chat.id, text, { parse_mode: 'HTML' });

    if (!normalizeProfileInput(match[1])) {
      await reply(`⚠️ Format salah. Gunakan: <code>/${command} ${escapeHtml(hint)}</code>\n\nContoh: <code>/${command} ${escapeHtml(example)}</code>${help ? await help() : ''}`);
      return;
    }

    let result = cleanProfileValue(field, match[1]);
    if (result.error) {
      await reply(`⚠️ ${escapeHtml(result.error)}`);
      return;
    }

    if (resolve) result = await resolve(result.value);
    if (result.error) {
      await reply(`⚠️ ${result.error}`);
      return;
    }

    await db.UserProfile.upsert({ user_id: msg.from.id, [field]: result.value });
    await reply(`✅ ${PROFILE_FIELDS[field].label} berhasil diperbarui menjadi <b>${escapeHtml(result.value)}</b>`);
  });
}

module.exports = { registerProfileCommand };
