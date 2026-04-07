const path = require('path');
const { perbaikiDeskripsi } = require('../utils/perbaikiDeskripsi');
const { downloadFile } = require('../utils/downloadFile');
const { getReplyMarkup, generateCaption, cleanDeskripsiAI } = require('../utils/helpers');
const { getCommandSuggestion } = require('../utils/commandSuggestions');
const { logEvent } = require('../utils/logger');
const db = require('../models');

module.exports = function (bot) {
  return async function (msg) {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const username = msg.from.username || `${msg.from.first_name} ${msg.from.last_name || ''}`.trim();

    if (msg.photo && !msg.caption) {
      await bot.sendMessage(chatId, '❌ Mohon sertakan *caption* saat mengirim foto. Caption akan digunakan sebagai deskripsi kegiatan.', {
        parse_mode: 'Markdown',
      });
      return;
    }

    const rawText = msg.caption || msg.text;

    if (!rawText || msg.text?.startsWith('/')) return;

    const suggestion = getCommandSuggestion(msg.text);
    if (suggestion) {
      await bot.sendMessage(chatId, `Mungkin maksud Anda *${suggestion}*?`, {
        parse_mode: 'Markdown',
      });
      return;
    }

    const userProfile = await db.UserProfile.findByPk(userId);
    const nama = userProfile?.nama;
    const nip = userProfile?.nip;
    const jabatan = userProfile?.jabatan;
    const unitKerja = userProfile?.unit_kerja;

    if (!nama || !nip || !jabatan || !unitKerja) {
      const pesanPeringatan = '⚠️ Untuk hasil terbaik dari AI, mohon lengkapi /profil Anda terlebih dahulu.\n\n'
        + 'Pastikan Anda telah mengatur:\n'
        + '• *Nama*: `/ubahnama <nama lengkap>`\n'
        + '• *NIP*: `/ubahnip <nomor NIP>`\n'
        + '• *Jabatan*: `/ubahjabatan <jabatan>`\n'
        + '• *Unit Kerja*: `/ubahunit <unit kerja>`\n\n'
        + 'Setelah profil lengkap, silakan kirim ulang laporan Anda.';

      await bot.sendMessage(chatId, pesanPeringatan, { parse_mode: 'Markdown' });
      return;
    }

    const loadingMsg = await bot.sendMessage(chatId, '⏳ Memproses laporan...');

    try {
      const aiStartedAt = Date.now();
      const { text: deskripsi, duration } = await perbaikiDeskripsi(rawText, unitKerja, jabatan);
      const cleanedDeskripsi = cleanDeskripsiAI(deskripsi);

      logEvent({
        event: 'ai_process',
        userId,
        action: 'generate_description',
        status: 'success',
        durationMs: duration || (Date.now() - aiStartedAt),
      });

      let fileName = null;

      if (msg.photo) {
        const fileId = msg.photo.at(-1).file_id;
        const file = await bot.getFile(fileId);
        const fileExt = path.extname(file.file_path);
        fileName = `${userId}_${Date.now()}${fileExt}`;
        const destPath = path.join(__dirname, '../uploads', fileName);

        await downloadFile(file.file_path, destPath);

        logEvent({
          event: 'file_download',
          userId,
          action: 'telegram_photo',
          status: 'success',
        });
      }

      await db.PendingReport.upsert({
        user_id: userId,
        chat_id: chatId,
        message_id: loadingMsg.message_id,
        username,
        raw: rawText,
        deskripsi_ai: cleanedDeskripsi,
        file_name: fileName,
        retry_count: 0,
        duration_ms: duration || null,
      });

      logEvent({
        event: 'pending_report',
        userId,
        action: 'upsert',
        status: 'success',
      });

      const caption = generateCaption({
        fileName,
        deskripsi: cleanedDeskripsi,
        retryCount: 0,
        duration,
      });

      await bot.editMessageText(caption, {
        chat_id: chatId,
        message_id: loadingMsg.message_id,
        parse_mode: 'Markdown',
        reply_markup: getReplyMarkup(),
      });
    } catch (err) {
      logEvent({
        event: 'laporan_submit',
        userId,
        action: 'process',
        status: 'error',
        error: err.message,
      });

      await bot.editMessageText('❌ Gagal memproses laporan.', {
        chat_id: chatId,
        message_id: loadingMsg.message_id,
      });
    }
  };
};
