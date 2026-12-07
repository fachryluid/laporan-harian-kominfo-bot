const { commandRegex } = require('../utils/commandRegex');
const db = require('../models');
const { escapeHtml } = require('../utils/helpers');

module.exports = (bot) => {
  bot.onText(commandRegex('profil'), async (msg) => {
    const userId = msg.from.id;
    const user = await db.UserProfile.findByPk(userId);

    const field = (value) => (value ? escapeHtml(value) : '<i>Belum diisi</i>');
    const fullname = user?.nama || msg.from.username || `${msg.from.first_name} ${msg.from.last_name || ''}`.trim();

    const response = '📄 <b>Profil Anda:</b>\n'
      + `Nama: ${escapeHtml(fullname)}\n`
      + `NIP: ${field(user?.nip)}\n`
      + `Jabatan: ${field(user?.jabatan)}\n`
      + `Unit Kerja: ${field(user?.unit_kerja)}\n\n`
      + '✏️ <b>Perintah untuk mengubah profil:</b>\n'
      + '/ubahnama &lt;nama lengkap&gt;\n'
      + '/ubahnip &lt;nomor NIP&gt;\n'
      + '/ubahjabatan &lt;jabatan&gt;\n'
      + '/ubahunit &lt;unit kerja&gt;';

    await bot.sendMessage(msg.chat.id, response, { parse_mode: 'HTML' });
  });
}