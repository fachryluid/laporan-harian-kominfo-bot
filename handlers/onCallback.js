const db = require('../models');
const { perbaikiDeskripsi } = require('../utils/perbaikiDeskripsi');
const { getReplyMarkup, generateCaption, cleanDeskripsiAI } = require('../utils/helpers');
const {
  reportSummary, savedReportMarkup, sendDeleteConfirmation, sendEditPrompt,
} = require('../utils/reports');
const { renderSettings } = require('../utils/settings');
const { getPromptMemories, listMemories, renderMemories } = require('../utils/memory');
const { mediaTypeFromName } = require('../utils/media');
const { removeUpload } = require('../utils/uploads');
const { runForUser } = require('../utils/userQueue');
const { accessDenial } = require('../utils/access');
const { logEvent } = require('../utils/logger');

const ERROR_TEXT = {
  simpan: 'Gagal menyimpan laporan.',
  simpan_asli: 'Gagal menyimpan laporan.',
  ulang: 'Gagal memperbaiki ulang.',
  batal: 'Gagal membatalkan laporan.',
};

const EVENT_NAME = {
  simpan: 'laporan_save',
  simpan_asli: 'laporan_save',
  ulang: 'laporan_retry',
  batal: 'laporan_cancel',
};

module.exports = function (bot) {
  const answerCallback = (query, text, showAlert = false) => bot
    .answerCallbackQuery(query.id, { text, show_alert: showAlert })
    .catch(() => {});

  const disableInlineKeyboard = (chatId, messageId) => bot
    .editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: messageId })
    .catch(() => {});

  async function save(query, userId, draftId, useAI) {
    const saved = await db.sequelize.transaction(async (transaction) => {
      const draft = await db.PendingReport.findByPk(userId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!draft || (draft.draft_id || '') !== draftId) return null;

      const report = await db.Laporan.create({
        user_id: userId,
        username: draft.username,
        deskripsi: draft.raw,
        deskripsi_ai: useAI ? draft.deskripsi_ai : null,
        foto: draft.file_name || null,
        // Tanggal laporan = waktu pesan dikirim, bukan waktu tombol ditekan.
        createdAt: draft.message_date || new Date(),
      }, { transaction });

      await draft.destroy({ transaction });
      return {
        reportId: report.id,
        chatId: draft.chat_id,
        messageId: draft.message_id,
        usedAI: useAI && !!draft.deskripsi_ai,
      };
    });

    if (!saved) {
      await answerCallback(query, 'Draf ini sudah diproses atau digantikan.', true);
      return;
    }

    await disableInlineKeyboard(saved.chatId, saved.messageId);
    await bot.sendMessage(
      saved.chatId,
      saved.usedAI ? '✅ Deskripsi berhasil disimpan!' : '✅ Deskripsi asli berhasil disimpan!',
      { reply_markup: savedReportMarkup(saved.reportId) },
    );
    await answerCallback(query, 'Berhasil diproses.');
  }

  async function retry(query, userId, draft) {
    const userProfile = await db.UserProfile.findByPk(userId);
    const { text, duration, usedAI, unclear } = await perbaikiDeskripsi(
      draft.raw,
      userProfile?.unit_kerja,
      userProfile?.jabatan,
      { memories: await getPromptMemories(userId) },
    );

    if (unclear) {
      await answerCallback(query, 'Deskripsi dinilai belum jelas. Batalkan lalu kirim ulang dengan lebih rinci.', true);
      return;
    }

    // Hasil AI sebelumnya dipertahankan jika percobaan ulang gagal.
    if (!usedAI) {
      await answerCallback(query, 'AI sedang tidak tersedia. Draf tidak berubah.', true);
      return;
    }

    const deskripsiAI = cleanDeskripsiAI(text);
    const retryCount = (draft.retry_count || 0) + 1;

    await draft.update({
      deskripsi_ai: deskripsiAI,
      retry_count: retryCount,
      duration_ms: duration || null,
    });

    await bot.editMessageText(generateCaption({
      mediaType: mediaTypeFromName(draft.file_name),
      deskripsi: deskripsiAI,
      retryCount,
      duration,
    }), {
      chat_id: draft.chat_id,
      message_id: draft.message_id,
      parse_mode: 'HTML',
      reply_markup: getReplyMarkup(draft.draft_id || ''),
    });

    await answerCallback(query, 'Deskripsi diperbarui.');
  }

  async function cancel(query, draft) {
    await draft.destroy();
    removeUpload(draft.file_name);
    await disableInlineKeyboard(draft.chat_id, draft.message_id);
    await bot.sendMessage(draft.chat_id, '🚫 Laporan dibatalkan.');
    await answerCallback(query, 'Laporan dibatalkan.');
  }

  async function handleDraft(query, action, draftId) {
    const userId = query.from.id;

    if (!Object.hasOwn(ERROR_TEXT, action)) {
      await answerCallback(query, 'Aksi tidak dikenali.');
      return;
    }

    try {
      const draft = await db.PendingReport.findByPk(userId);

      if (!draft || (draft.draft_id || '') !== draftId) {
        await answerCallback(query, 'Draf ini sudah diproses atau digantikan.', true);
        return;
      }

      // Membatalkan draf tetap boleh; menyimpan dan memakai AI tidak.
      const denial = action === 'batal' ? null : accessDenial(await db.UserProfile.findByPk(userId));
      if (denial) {
        await answerCallback(query, denial, true);
        return;
      }

      if (action === 'ulang') await retry(query, userId, draft);
      else if (action === 'batal') await cancel(query, draft);
      else await save(query, userId, draftId, action === 'simpan');

      logEvent({ event: EVENT_NAME[action], userId, action, status: 'success' });
    } catch (err) {
      logEvent({ event: EVENT_NAME[action], userId, action, status: 'error', error: err.message });
      await answerCallback(query, ERROR_TEXT[action], true);
    }
  }

  async function handleDelete(query, action, laporanId) {
    const userId = query.from.id;
    const chatId = query.message.chat.id;
    const messageId = query.message.message_id;

    if (action === 'cancel') {
      await bot.editMessageText('❎ Penghapusan laporan dibatalkan.', {
        chat_id: chatId,
        message_id: messageId,
      }).catch(() => {});
      await answerCallback(query, 'Dibatalkan.');
      return;
    }

    if (!['ask', 'confirm'].includes(action) || !laporanId) {
      await answerCallback(query, 'Format aksi tidak valid.');
      return;
    }

    try {
      const laporan = await db.Laporan.findOne({ where: { id: laporanId, user_id: userId } });

      if (!laporan) {
        await answerCallback(query, 'Laporan tidak ditemukan atau sudah dihapus.', true);
        return;
      }

      if (action === 'ask') {
        await sendDeleteConfirmation(bot, chatId, laporan);
        await answerCallback(query);
        return;
      }

      const denial = accessDenial(await db.UserProfile.findByPk(userId));
      if (denial) {
        await answerCallback(query, denial, true);
        return;
      }

      await laporan.destroy();
      removeUpload(laporan.foto);

      await bot.editMessageText(
        `🗑️ Laporan berhasil dihapus.\n\n${reportSummary(laporan)}`,
        { chat_id: chatId, message_id: messageId, parse_mode: 'HTML' },
      );

      logEvent({ event: 'laporan_delete', userId, action: 'hapus_confirm', status: 'success' });
      await answerCallback(query, 'Laporan dihapus.');
    } catch (err) {
      logEvent({ event: 'laporan_delete', userId, action: 'hapus_confirm', status: 'error', error: err.message });
      await answerCallback(query, 'Gagal menghapus laporan.', true);
    }
  }

  async function handleMemory(query, action, memoryId) {
    const userId = query.from.id;
    const target = { chat_id: query.message.chat.id, message_id: query.message.message_id };

    try {
      if (action === 'del' && memoryId) {
        // user_id ikut difilter agar pengguna hanya bisa menghapus miliknya.
        const removed = await db.UserMemory.destroy({ where: { id: memoryId, user_id: userId } });
        const { text, replyMarkup } = renderMemories(await listMemories(userId));
        await bot.editMessageText(text, { ...target, parse_mode: 'HTML', reply_markup: replyMarkup }).catch(() => {});
        await answerCallback(query, removed ? 'Memori dihapus.' : 'Memori sudah tidak ada.');
      } else if (action === 'clear') {
        await db.UserMemory.destroy({ where: { user_id: userId } });
        await bot.editMessageText('🧹 Semua memori sudah dihapus.', target).catch(() => {});
        await answerCallback(query, 'Dihapus.');
      } else if (action === 'keep') {
        await bot.editMessageText('❎ Memori tidak jadi dihapus.', target).catch(() => {});
        await answerCallback(query, 'Dibatalkan.');
      } else {
        await answerCallback(query, 'Aksi tidak dikenali.');
      }
    } catch (err) {
      logEvent({ event: 'memory', userId, action, status: 'error', error: err.message });
      await answerCallback(query, 'Gagal memproses memori.', true);
    }
  }

  async function handleEdit(query, action, laporanId) {
    const userId = query.from.id;

    try {
      const laporan = action === 'ask' && laporanId
        ? await db.Laporan.findOne({ where: { id: laporanId, user_id: userId } })
        : null;

      if (!laporan) {
        await answerCallback(query, 'Laporan tidak ditemukan atau sudah dihapus.', true);
        return;
      }

      await sendEditPrompt(bot, query.message.chat.id, laporan);
      await answerCallback(query);
    } catch (err) {
      logEvent({ event: 'laporan_edit', userId, action, status: 'error', error: err.message });
      await answerCallback(query, 'Gagal membuka edit laporan.', true);
    }
  }

  async function handleSetting(query, name, value) {
    const userId = query.from.id;

    if (name !== 'ai' || !['on', 'off'].includes(value)) {
      await answerCallback(query, 'Aksi tidak dikenali.');
      return;
    }

    try {
      const aiEnabled = value === 'on';
      await db.UserProfile.upsert({ user_id: userId, ai_enabled: aiEnabled });

      const { text, replyMarkup } = renderSettings(aiEnabled);
      await bot.editMessageText(text, {
        chat_id: query.message.chat.id,
        message_id: query.message.message_id,
        parse_mode: 'HTML',
        reply_markup: replyMarkup,
      }).catch(() => {}); // klik ganda: isi pesan tidak berubah
      await answerCallback(query, aiEnabled ? 'AI diaktifkan.' : 'AI dimatikan.');
    } catch (err) {
      logEvent({ event: 'setting', userId, action: `${name}:${value}`, status: 'error', error: err.message });
      await answerCallback(query, 'Gagal menyimpan pengaturan.', true);
    }
  }

  return async function (query) {
    if (query.message?.chat.type !== 'private') {
      await answerCallback(query, 'Gunakan chat pribadi dengan bot.', true);
      return;
    }

    const [scope, action, id] = (query.data || '').split(':');

    if (scope === 'laporan') {
      await runForUser(query.from.id, () => handleDraft(query, action, id || ''));
    } else if (scope === 'hapus') {
      await handleDelete(query, action, id);
    } else if (scope === 'memori') {
      await handleMemory(query, action, id);
    } else if (scope === 'ubah') {
      await handleEdit(query, action, id);
    } else if (scope === 'setting') {
      await handleSetting(query, action, id);
    } else {
      await answerCallback(query, 'Aksi tidak dikenali.');
    }
  };
};
