const { commandRegex } = require('../utils/commandRegex');
const db = require('../models');
const { getLatestGitTag, escapeHtml } = require('../utils/helpers');

module.exports = (bot) => {
  bot.onText(commandRegex('start'), async (msg) => {
    const userId = msg.from.id;
    const userProfile = await db.UserProfile.findByPk(userId);

    const chatId = msg.chat.id;
    const username = userProfile?.nama || msg.from.first_name || 'Pengguna';

    const version = getLatestGitTag();

    const welcomeMessage = `
👋 Hai, ${escapeHtml(username)}!
Selamat datang di <b>Bot Laporan Harian Diskominfo-SP Kab. Buol</b>.

📝 <b>Cara mengisi laporan:</b>
- Kirim <b>teks biasa</b> → akan disimpan sebagai laporan harian.
- Kirim <b>1 foto atau 1 video dengan caption</b> → akan disimpan beserta filenya.

📋 <b>Perintah yang tersedia:</b>
/commands - Lihat daftar perintah yang tersedia.

🚀 Silakan mulai dengan mengirim laporan harianmu sekarang juga.

Bot ini dikembangkan oleh <b>Bidang E-Government - Dinas Komunikasi, Informatika, Statistik Dan Persandian Kab. Buol</b>. ${escapeHtml(version)} © 2025. All rights reserved.
    `;

    bot.sendMessage(chatId, welcomeMessage, { parse_mode: 'HTML' });
  });
};