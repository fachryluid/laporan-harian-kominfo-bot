const moment = require('moment');
require('moment/locale/id');
const db = require('../models');
const { escapeHtml, truncate } = require('./helpers');
const { accessDenial } = require('./access');

// Penanda pada pesan permintaan edit; balasan ke pesan ini dianggap deskripsi baru.
const EDIT_PROMPT = /^✏️ Edit laporan #(\d+)/;

const finalDescription = (report) => report.deskripsi_ai ?? report.deskripsi;

const formatTime = (date) => moment(date).locale('id').format('dddd, DD MMMM YYYY HH:mm');

const findLatestReport = (userId) => db.Laporan.findOne({
  where: { user_id: userId },
  order: [['createdAt', 'DESC'], ['id', 'DESC']],
});

const reportSummary = (report) => `🗓️ <b>Waktu:</b> <i>${escapeHtml(formatTime(report.createdAt))}</i>\n`
  + `📝 <b>Deskripsi:</b> <i>${escapeHtml(truncate(finalDescription(report), 300))}</i>`;

/** Tombol yang menempel pada pesan "laporan tersimpan". */
const savedReportMarkup = (reportId) => ({
  inline_keyboard: [[
    { text: '✏️ Edit', callback_data: `ubah:ask:${reportId}` },
    { text: '🗑️ Hapus', callback_data: `hapus:ask:${reportId}` },
  ]],
});

function sendDeleteConfirmation(bot, chatId, report) {
  return bot.sendMessage(chatId, `⚠️ Apakah Anda yakin ingin menghapus laporan berikut?\n\n${reportSummary(report)}`, {
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: [[
        { text: '✅ Ya, hapus', callback_data: `hapus:confirm:${report.id}` },
        { text: '❌ Batal', callback_data: 'hapus:cancel' },
      ]],
    },
  });
}

function sendEditPrompt(bot, chatId, report) {
  const text = `✏️ Edit laporan #${report.id}\n\n`
    + `Deskripsi saat ini:\n<code>${escapeHtml(truncate(finalDescription(report), 3000))}</code>\n\n`
    + 'Balas (reply) pesan ini dengan deskripsi yang baru.';

  return bot.sendMessage(chatId, text, { parse_mode: 'HTML', reply_markup: { force_reply: true } });
}

/** Mengganti deskripsi dengan kalimat pengguna apa adanya. Mengembalikan teks balasan (HTML). */
async function editReport(userId, reportId, input) {
  const deskripsi = input?.trim();
  if (!deskripsi) return { text: '⚠️ Deskripsi baru tidak boleh kosong.' };

  const denial = accessDenial(await db.UserProfile.findByPk(userId));
  if (denial) return { text: denial };

  const report = await db.Laporan.findOne({ where: { id: reportId, user_id: userId } });
  if (!report) return { text: '⚠️ Laporan tidak ditemukan atau sudah dihapus.' };

  await report.update({ deskripsi, deskripsi_ai: null });

  return {
    text: `✅ Laporan berhasil diubah.\n\n${reportSummary(report)}`,
    replyMarkup: savedReportMarkup(report.id),
  };
}

module.exports = {
  EDIT_PROMPT,
  findLatestReport,
  reportSummary,
  savedReportMarkup,
  sendDeleteConfirmation,
  sendEditPrompt,
  editReport,
};
