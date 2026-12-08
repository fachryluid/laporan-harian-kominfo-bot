const fs = require('fs');
const path = require('path');
const db = require('../models');
const { logEvent } = require('../utils/logger');
const { commandRegex } = require('../utils/commandRegex');
const { buildLaporanWorkbook } = require('../utils/exportLaporan');
const { storageUrl } = require('../config/keys');

const moment = require('moment');
require('moment/locale/id');
moment.locale('id'); // agar "Juni", "Februari" dll dikenali

module.exports = (bot) => {
  bot.onText(commandRegex('unduh'), async (msg, match) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const arg = match[1];
    const username = msg.from.username || `${msg.from.first_name} ${msg.from.last_name || ''}`;

    let bulan, tahun;

    if (arg) {
      const parsed = moment(arg, 'MMMM YYYY', true);
      if (!parsed.isValid()) {
        return bot.sendMessage(chatId, '❌ Format salah. Gunakan contoh: `/unduh Juni 2025`', { parse_mode: 'Markdown' });
      }
      bulan = parsed.month();
      tahun = parsed.year();
    } else {
      bulan = moment().month();
      tahun = moment().year();
    }
    let filepath = null;
    const startedAt = Date.now();

    try {
      // --- Pengambilan Data (Tidak Berubah) ---
      const whereClause = { user_id: userId };
      if (bulan !== null && tahun !== null) {
        const awalBulan = moment({ year: tahun, month: bulan, day: 1 }).startOf('month').toDate();
        const akhirBulan = moment({ year: tahun, month: bulan, day: 1 }).endOf('month').toDate();
        whereClause.createdAt = { [db.Sequelize.Op.between]: [awalBulan, akhirBulan] };
      }
      const userProfile = await db.UserProfile.findByPk(userId);
      const laporan = await db.Laporan.findAll({ where: whereClause, order: [['createdAt', 'ASC']] });

      if (!laporan.length) {
        return bot.sendMessage(chatId, '📭 Tidak ada laporan ditemukan untuk periode tersebut.');
      }

      const workbook = buildLaporanWorkbook({ userProfile, laporan, username, storageUrl });

      // --- Penyimpanan File (Tidak Berubah) ---
      const namaBulan = bulan !== null ? moment().month(bulan).format('MMMM') : '';
      const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const namaFile = `laporan_${userId}_${namaBulan}_${tahun || 'semua'}_${uniqueSuffix}.xlsx`;
      filepath = path.join(__dirname, '..', namaFile);

      await workbook.xlsx.writeFile(filepath);
      await bot.sendDocument(chatId, filepath);
      logEvent({
        event: 'laporan_export',
        userId,
        action: 'unduh',
        status: 'success',
        durationMs: Date.now() - startedAt,
      });
    } catch (err) {
      console.error('❌ Gagal unduh laporan:', err);
      bot.sendMessage(chatId, '❌ Gagal mengunduh laporan.');
      logEvent({
        event: 'laporan_export',
        userId,
        action: 'unduh',
        status: 'error',
        durationMs: Date.now() - startedAt,
        error: err.message,
      });
    } finally {
      if (filepath && fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
      }
    }
  });
};
