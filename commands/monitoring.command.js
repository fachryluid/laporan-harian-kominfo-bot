const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');
const moment = require('moment');
require('moment/locale/id');
const db = require('../models');
const { logEvent } = require('../utils/logger');
const { commandRegex } = require('../utils/commandRegex');

moment.locale('id');

// Diisi lewat env MONITORING_USER_IDS (ID Telegram dipisah koma).
function getAuthorizedIds() {
  return (process.env.MONITORING_USER_IDS || '')
    .split(',')
    .map((id) => Number(id.trim()))
    .filter(Boolean);
}

// Hari kerja (Senin-Jumat) dalam periode, sampai hari ini. Hari libur nasional tidak dikecualikan.
function countWorkdays(start, end) {
  const last = moment.min(moment(end), moment());
  let total = 0;
  for (const day = moment(start); day.isSameOrBefore(last, 'day'); day.add(1, 'day')) {
    if (day.day() >= 1 && day.day() <= 5) total += 1;
  }
  return total;
}

function hasCompleteProfile(profile) {
  if (!profile) return false;
  return Boolean(
    profile.nama?.trim()
      && profile.nip?.trim()
      && profile.jabatan?.trim()
      && profile.unit_kerja?.trim(),
  );
}

function parsePeriod(arg) {
  if (!arg) {
    return {
      month: moment().month(),
      year: moment().year(),
    };
  }

  const parsed = moment(arg, 'MMMM YYYY', true);
  if (!parsed.isValid()) return null;

  return {
    month: parsed.month(),
    year: parsed.year(),
  };
}

module.exports = (bot) => {
  bot.onText(commandRegex('monitoring'), async (msg, match) => {
    const chatId = msg.chat.id;
    const userId = Number(msg.from.id);
    const arg = match[1];
    const startedAt = Date.now();
    let filepath = null;

    if (!getAuthorizedIds().includes(userId)) {
      await bot.sendMessage(chatId, '⛔ Command ini hanya dapat digunakan oleh petugas monitoring yang berwenang.');
      logEvent({
        event: 'monitoring_export',
        userId,
        action: 'unauthorized_access',
        status: 'error',
      });
      return;
    }

    const period = parsePeriod(arg);
    if (!period) {
      await bot.sendMessage(chatId, '❌ Format salah. Gunakan contoh: `/monitoring Juni 2025`', {
        parse_mode: 'Markdown',
      });
      return;
    }

    const awalBulan = moment({ year: period.year, month: period.month, day: 1 }).startOf('month').toDate();
    const akhirBulan = moment({ year: period.year, month: period.month, day: 1 }).endOf('month').toDate();
    const periodLabel = `${moment().month(period.month).format('MMMM')} ${period.year}`;

    try {
      const laporan = await db.Laporan.findAll({
        where: {
          createdAt: {
            [db.Sequelize.Op.between]: [awalBulan, akhirBulan],
          },
        },
        order: [['createdAt', 'ASC']],
      });

      if (!laporan.length) {
        await bot.sendMessage(chatId, `📭 Tidak ada data laporan untuk periode *${periodLabel}*.`, {
          parse_mode: 'Markdown',
        });
        return;
      }

      const activeUserIds = [...new Set(laporan.map((item) => Number(item.user_id)))];
      const profiles = await db.UserProfile.findAll({
        where: { user_id: { [db.Sequelize.Op.in]: activeUserIds } },
      });
      const profileMap = new Map(profiles.map((profile) => [Number(profile.user_id), profile]));

      const perUser = new Map();
      const perDay = new Map();
      const perDayUsers = new Map();
      let totalAI = 0;
      let totalOriginal = 0;
      let totalFoto = 0;

      for (const item of laporan) {
        const uid = Number(item.user_id);
        const dateKey = moment(item.createdAt).format('YYYY-MM-DD');

        if (!perUser.has(uid)) {
          perUser.set(uid, {
            userId: uid,
            username: item.username || '-',
            total: 0,
            ai: 0,
            original: 0,
            foto: 0,
            activeDates: new Set(),
          });
        }

        const userStat = perUser.get(uid);
        userStat.total += 1;
        userStat.username = item.username || userStat.username;
        userStat.activeDates.add(dateKey);

        if (item.deskripsi_ai) {
          userStat.ai += 1;
          totalAI += 1;
        } else {
          userStat.original += 1;
          totalOriginal += 1;
        }

        if (item.foto) {
          userStat.foto += 1;
          totalFoto += 1;
        }

        perDay.set(dateKey, (perDay.get(dateKey) || 0) + 1);
        if (!perDayUsers.has(dateKey)) perDayUsers.set(dateKey, new Set());
        perDayUsers.get(dateKey).add(uid);
      }

      const activeUsers = activeUserIds.length;
      const totalLaporan = laporan.length;
      const usersWithCompleteProfile = activeUserIds
        .filter((uid) => hasCompleteProfile(profileMap.get(uid)))
        .length;

      const profileCompletenessRate = activeUsers
        ? (usersWithCompleteProfile / activeUsers) * 100
        : 0;
      const aiAdoptionRate = totalLaporan
        ? (totalAI / totalLaporan) * 100
        : 0;
      const photoDocumentationRate = totalLaporan
        ? (totalFoto / totalLaporan) * 100
        : 0;
      const averagePerUser = activeUsers
        ? totalLaporan / activeUsers
        : 0;

      const workdays = countWorkdays(awalBulan, akhirBulan);
      const averageActiveDays = [...perUser.values()]
        .reduce((sum, user) => sum + user.activeDates.size, 0) / activeUsers;
      const intensityRate = workdays ? Math.min(100, (averageActiveDays / workdays) * 100) : 0;

      const workbook = new ExcelJS.Workbook();

      const summary = workbook.addWorksheet('Ringkasan');
      summary.columns = [
        { header: 'Indikator', key: 'indikator', width: 52 },
        { header: 'Nilai', key: 'nilai', width: 32 },
      ];
      summary.getRow(1).font = { bold: true };

      summary.addRows([
        { indikator: 'Periode Monitoring', nilai: periodLabel },
        { indikator: 'Total Laporan Masuk', nilai: totalLaporan },
        { indikator: 'Total Pengguna Aktif', nilai: activeUsers },
        { indikator: 'Rata-rata Laporan per Pengguna Aktif', nilai: averagePerUser.toFixed(2) },
        { indikator: 'Laporan dengan Deskripsi AI', nilai: `${totalAI} (${aiAdoptionRate.toFixed(2)}%)` },
        { indikator: 'Laporan Disimpan sebagai Asli', nilai: `${totalOriginal} (${(100 - aiAdoptionRate).toFixed(2)}%)` },
        { indikator: 'Laporan dengan Dokumentasi Foto/Video', nilai: `${totalFoto} (${photoDocumentationRate.toFixed(2)}%)` },
        { indikator: 'Pengguna Aktif dengan Profil Lengkap', nilai: `${usersWithCompleteProfile}/${activeUsers} (${profileCompletenessRate.toFixed(2)}%)` },
      ]);

      const sop = workbook.addWorksheet('Evaluasi SOP');
      sop.columns = [
        { header: 'Aspek SOP', key: 'aspek', width: 46 },
        { header: 'Metode Ukur', key: 'metode', width: 42 },
        { header: 'Capaian', key: 'capaian', width: 22 },
        { header: 'Interpretasi', key: 'interpretasi', width: 42 },
      ];
      sop.getRow(1).font = { bold: true };

      sop.addRows([
        {
          aspek: 'Kelengkapan profil pengguna aktif',
          metode: 'Proporsi user aktif yang memiliki nama, NIP, jabatan, unit kerja',
          capaian: `${profileCompletenessRate.toFixed(2)}%`,
          interpretasi: profileCompletenessRate >= 95 ? 'Sangat baik' : 'Perlu pembinaan profil',
        },
        {
          aspek: 'Pemanfaatan fitur perbaikan AI',
          metode: 'Proporsi laporan yang disimpan dengan deskripsi AI',
          capaian: `${aiAdoptionRate.toFixed(2)}%`,
          interpretasi: aiAdoptionRate >= 60 ? 'Pemanfaatan baik' : 'Perlu sosialisasi manfaat AI',
        },
        {
          aspek: 'Ketersediaan dokumentasi foto/video',
          metode: 'Proporsi laporan yang memiliki file foto/video',
          capaian: `${photoDocumentationRate.toFixed(2)}%`,
          interpretasi: photoDocumentationRate >= 40 ? 'Cukup baik' : 'Perlu dorongan bukti dokumentasi',
        },
        {
          aspek: 'Intensitas pelaporan',
          metode: 'Rata-rata hari melapor per pengguna aktif dibanding hari kerja berjalan',
          capaian: `${intensityRate.toFixed(2)}% (${averageActiveDays.toFixed(1)}/${workdays} hari)`,
          interpretasi: intensityRate >= 60 ? 'Aktif' : 'Perlu peningkatan kedisiplinan input',
        },
      ]);

      const daily = workbook.addWorksheet('Frekuensi Harian');
      daily.columns = [
        { header: 'Tanggal', key: 'tanggal', width: 22 },
        { header: 'Hari', key: 'hari', width: 18 },
        { header: 'Jumlah Laporan', key: 'jumlah', width: 18 },
        { header: 'Pengguna Aktif', key: 'pengguna', width: 18 },
      ];
      daily.getRow(1).font = { bold: true };

      const sortedDays = [...perDay.keys()].sort();
      for (const day of sortedDays) {
        daily.addRow({
          tanggal: moment(day).format('DD MMMM YYYY'),
          hari: moment(day).format('dddd'),
          jumlah: perDay.get(day),
          pengguna: perDayUsers.get(day)?.size || 0,
        });
      }

      const userSheet = workbook.addWorksheet('Pemanfaatan Pengguna');
      userSheet.columns = [
        { header: 'User ID', key: 'user_id', width: 14 },
        { header: 'Username', key: 'username', width: 24 },
        { header: 'Total Laporan', key: 'total', width: 16 },
        { header: 'Hari Aktif', key: 'hari_aktif', width: 12 },
        { header: 'Rata-rata/Hari Aktif', key: 'rerata', width: 20 },
        { header: 'Simpan AI', key: 'ai', width: 12 },
        { header: 'Simpan Asli', key: 'asli', width: 12 },
        { header: 'Dengan Foto/Video', key: 'foto', width: 12 },
        { header: 'Profil Lengkap', key: 'profil', width: 14 },
      ];
      userSheet.getRow(1).font = { bold: true };

      const userRows = [...perUser.values()]
        .sort((a, b) => b.total - a.total)
        .map((entry) => {
          const profile = profileMap.get(entry.userId);
          const hariAktif = entry.activeDates.size;
          return {
            user_id: entry.userId,
            username: entry.username,
            total: entry.total,
            hari_aktif: hariAktif,
            rerata: hariAktif ? (entry.total / hariAktif).toFixed(2) : '0.00',
            ai: entry.ai,
            asli: entry.original,
            foto: entry.foto,
            profil: hasCompleteProfile(profile) ? 'Ya' : 'Tidak',
          };
        });
      userSheet.addRows(userRows);

      const safePeriod = periodLabel.replace(/\s+/g, '_').toLowerCase();
      const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const fileName = `monitoring_penggunaan_${safePeriod}_${uniqueSuffix}.xlsx`;
      filepath = path.join(__dirname, '..', fileName);

      await workbook.xlsx.writeFile(filepath);
      await bot.sendDocument(chatId, filepath, {
        caption: `📊 Laporan monitoring penggunaan sistem periode *${periodLabel}*`,
        parse_mode: 'Markdown',
      });

      logEvent({
        event: 'monitoring_export',
        userId,
        action: 'monitoring',
        status: 'success',
        durationMs: Date.now() - startedAt,
        extra: { period: periodLabel, total_laporan: totalLaporan, active_users: activeUsers },
      });
    } catch (err) {
      logEvent({
        event: 'monitoring_export',
        userId,
        action: 'monitoring',
        status: 'error',
        durationMs: Date.now() - startedAt,
        error: err.message,
      });
      await bot.sendMessage(chatId, '❌ Gagal membuat laporan monitoring.');
    } finally {
      if (filepath && fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
      }
    }
  });
};
