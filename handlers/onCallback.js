const fs = require('fs');
const path = require('path');
const db = require('../models');
const { perbaikiDeskripsi } = require('../utils/perbaikiDeskripsi');
const { getReplyMarkup, generateCaption, cleanDeskripsiAI } = require('../utils/helpers');
const { logEvent } = require('../utils/logger');

function answerCallback(bot, query, text, showAlert = false) {
  return bot.answerCallbackQuery(query.id, { text, show_alert: showAlert }).catch(() => { });
}

async function disableInlineKeyboard(bot, chatId, messageId) {
  await bot.editMessageReplyMarkup({ inline_keyboard: [] }, {
    chat_id: chatId,
    message_id: messageId,
  });
}

module.exports = function (bot) {
  return async function (query) {
    const userId = query.from.id;
    const data = query.data || '';

    if (data.startsWith('laporan:')) {
      const action = data.split(':')[1];
      let pendingReport;

      try {
        pendingReport = await db.PendingReport.findByPk(userId);
      } catch (err) {
        logEvent({
          event: 'pending_report',
          userId,
          action: 'find',
          status: 'error',
          error: err.message,
        });
        await answerCallback(bot, query, 'Terjadi kesalahan saat memproses data.');
        return;
      }

      if (!pendingReport) {
        await answerCallback(bot, query, 'Tidak ada laporan tertunda.');
        return;
      }

      const laporan = {
        deskripsi: pendingReport.deskripsi_ai,
        raw: pendingReport.raw,
        fileName: pendingReport.file_name,
        username: pendingReport.username,
        chatId: pendingReport.chat_id,
        messageId: pendingReport.message_id,
        retryCount: pendingReport.retry_count,
        duration: pendingReport.duration_ms,
      };

      if (action === 'simpan' || action === 'simpan_asli') {
        try {
          const saveResult = await db.sequelize.transaction(async (transaction) => {
            const lockedPending = await db.PendingReport.findByPk(userId, {
              transaction,
              lock: transaction.LOCK.UPDATE,
            });

            if (!lockedPending) return { processed: false };

            await db.Laporan.create({
              user_id: userId,
              username: lockedPending.username,
              deskripsi: lockedPending.raw,
              deskripsi_ai: action === 'simpan' ? lockedPending.deskripsi_ai : null,
              foto: lockedPending.file_name || null,
            }, { transaction });

            await lockedPending.destroy({ transaction });
            return { processed: true };
          });

          if (!saveResult.processed) {
            await answerCallback(bot, query, 'Laporan sudah diproses sebelumnya.');
            return;
          }

          await disableInlineKeyboard(bot, laporan.chatId, laporan.messageId);

          await bot.sendMessage(
            laporan.chatId,
            action === 'simpan'
              ? '✅ Deskripsi berhasil disimpan!'
              : '✅ Deskripsi asli berhasil disimpan!',
          );

          logEvent({
            event: 'laporan_save',
            userId,
            action,
            status: 'success',
          });

          await answerCallback(bot, query, 'Berhasil diproses.');
          return;
        } catch (err) {
          logEvent({
            event: 'laporan_save',
            userId,
            action,
            status: 'error',
            error: err.message,
          });
          await bot.sendMessage(laporan.chatId, '❌ Gagal menyimpan laporan.');
          await answerCallback(bot, query, 'Gagal menyimpan laporan.');
          return;
        }
      }

      if (action === 'ulang') {
        try {
          const userProfile = await db.UserProfile.findByPk(userId);
          const jabatan = userProfile?.jabatan;
          const unitKerja = userProfile?.unit_kerja;
          const nextRetryCount = (laporan.retryCount || 0) + 1;

          const { text: newDeskripsi, duration: newDuration } = await perbaikiDeskripsi(
            laporan.raw,
            unitKerja,
            jabatan,
          );

          const cleanedDeskripsi = cleanDeskripsiAI(newDeskripsi);

          await db.PendingReport.update({
            deskripsi_ai: cleanedDeskripsi,
            retry_count: nextRetryCount,
            duration_ms: newDuration || null,
          }, {
            where: { user_id: userId },
          });

          const caption = generateCaption({
            fileName: laporan.fileName,
            deskripsi: cleanedDeskripsi,
            retryCount: nextRetryCount,
            duration: newDuration,
          });

          await bot.editMessageText(caption, {
            chat_id: laporan.chatId,
            message_id: laporan.messageId,
            parse_mode: 'Markdown',
            reply_markup: getReplyMarkup(),
          });

          logEvent({
            event: 'laporan_retry',
            userId,
            action: 'ulang',
            status: 'success',
            durationMs: newDuration || null,
          });

          await answerCallback(bot, query, 'Deskripsi diperbarui.');
          return;
        } catch (err) {
          logEvent({
            event: 'laporan_retry',
            userId,
            action: 'ulang',
            status: 'error',
            error: err.message,
          });
          await bot.sendMessage(laporan.chatId, '❌ Gagal memperbaiki ulang.');
          await answerCallback(bot, query, 'Gagal memperbaiki ulang.');
          return;
        }
      }

      if (action === 'batal') {
        try {
          await db.PendingReport.destroy({ where: { user_id: userId } });

          if (laporan.fileName) {
            const filePath = path.join(__dirname, '../uploads', laporan.fileName);
            fs.unlink(filePath, () => { });
          }

          await disableInlineKeyboard(bot, laporan.chatId, laporan.messageId);
          await bot.sendMessage(laporan.chatId, '🚫 Laporan dibatalkan.');

          logEvent({
            event: 'laporan_cancel',
            userId,
            action: 'batal',
            status: 'success',
          });

          await answerCallback(bot, query, 'Laporan dibatalkan.');
          return;
        } catch (err) {
          logEvent({
            event: 'laporan_cancel',
            userId,
            action: 'batal',
            status: 'error',
            error: err.message,
          });
          await bot.sendMessage(laporan.chatId, '❌ Gagal membatalkan laporan.');
          await answerCallback(bot, query, 'Gagal membatalkan laporan.');
          return;
        }
      }

      await answerCallback(bot, query, 'Aksi tidak dikenali.');
      return;
    }

    if (data.startsWith('hapus:')) {
      const [prefix, action, laporanId] = data.split(':');
      if (prefix !== 'hapus') {
        await answerCallback(bot, query, 'Aksi tidak dikenali.');
        return;
      }

      const msg = query.message;
      const chatId = msg.chat.id;

      if (action === 'cancel') {
        try {
          await bot.editMessageText('❎ Penghapusan laporan dibatalkan.', {
            chat_id: chatId,
            message_id: msg.message_id,
          });
        } catch (_) { }

        await answerCallback(bot, query, 'Dibatalkan.');
        return;
      }

      if (action !== 'confirm' || !laporanId) {
        await answerCallback(bot, query, 'Format aksi tidak valid.');
        return;
      }

      try {
        const laporan = await db.Laporan.findOne({
          where: { id: laporanId, user_id: userId },
        });

        if (!laporan) {
          await answerCallback(bot, query, 'Laporan tidak ditemukan atau sudah dihapus.', true);
          return;
        }

        await laporan.destroy();

        const createdAt = new Date(laporan.createdAt);
        const waktu = createdAt.toLocaleString('id-ID');
        const deskripsi = laporan.deskripsi.length > 100
          ? `${laporan.deskripsi.slice(0, 100)}...`
          : laporan.deskripsi;

        await bot.editMessageText(
          `🗑️ Laporan terakhir berhasil dihapus.\n\n🗓️ *Waktu:* _${waktu}_\n📝 *Deskripsi:* _${deskripsi}_`,
          {
            chat_id: chatId,
            message_id: msg.message_id,
            parse_mode: 'Markdown',
          },
        );

        logEvent({
          event: 'laporan_delete',
          userId,
          action: 'hapus_confirm',
          status: 'success',
        });

        await answerCallback(bot, query, 'Laporan dihapus.');
        return;
      } catch (err) {
        logEvent({
          event: 'laporan_delete',
          userId,
          action: 'hapus_confirm',
          status: 'error',
          error: err.message,
        });
        await answerCallback(bot, query, 'Gagal menghapus laporan.');
        return;
      }
    }

    await answerCallback(bot, query, 'Aksi tidak dikenali.');
  };
};
