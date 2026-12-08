const crypto = require('crypto');
const path = require('path');
const { perbaikiDeskripsi } = require('../utils/perbaikiDeskripsi');
const { downloadFile } = require('../utils/downloadFile');
const { getReplyMarkup, generateCaption, cleanDeskripsiAI } = require('../utils/helpers');
const { getCommandSuggestion } = require('../utils/commandSuggestions');
const { getCommandNames } = require('../utils/commandLoader');
const { getPromptMemories } = require('../utils/memory');
const { extractMedia, MAX_FILE_BYTES } = require('../utils/media');
const { createUploadName, uploadPath, storeUpload, removeUpload } = require('../utils/uploads');
const { runForUser } = require('../utils/userQueue');
const { logEvent } = require('../utils/logger');
const { isAiEnabled } = require('../utils/settings');
const { accessDenial } = require('../utils/access');
const {
  EDIT_PROMPT, editReport, reportSummary, savedReportMarkup,
} = require('../utils/reports');
const db = require('../models');

const ALBUM_MEMORY_MS = 60000;

module.exports = function (bot) {
  const rejectedAlbums = new Set();

  async function downloadMedia(userId, media) {
    const file = await bot.getFile(media.fileId);
    const fileName = createUploadName(userId, path.extname(file.file_path));
    await downloadFile(file.file_path, uploadPath(fileName));
    await storeUpload(fileName);
    logEvent({ event: 'file_download', userId, action: `telegram_${media.type}`, status: 'success' });
    return fileName;
  }

  /** AI dimatikan pengguna: kalimatnya langsung menjadi laporan, tanpa konfirmasi. */
  async function saveDirectly(msg, username, rawText, media) {
    const userId = msg.from.id;
    let fileName = null;

    try {
      if (media) fileName = await downloadMedia(userId, media);

      const report = await db.Laporan.create({
        user_id: userId,
        username,
        deskripsi: rawText,
        deskripsi_ai: null,
        foto: fileName,
        createdAt: new Date(msg.date * 1000),
      });

      logEvent({ event: 'laporan_save', userId, action: 'langsung', status: 'success' });
      await bot.sendMessage(msg.chat.id, `✅ Laporan tersimpan.\n\n${reportSummary(report)}`, {
        parse_mode: 'HTML',
        reply_markup: savedReportMarkup(report.id),
      });
    } catch (err) {
      logEvent({ event: 'laporan_save', userId, action: 'langsung', status: 'error', error: err.message });
      // File dibuang hanya jika tidak tercatat pada laporan mana pun.
      const used = fileName && await db.Laporan.count({ where: { foto: fileName } }).catch(() => 1);
      if (fileName && !used) removeUpload(fileName);
      await bot.sendMessage(msg.chat.id, '❌ Gagal menyimpan laporan. Silakan kirim ulang.');
    }
  }

  async function processReport(msg, rawText, media) {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const username = (msg.from.username || `${msg.from.first_name} ${msg.from.last_name || ''}`).trim();

    const userProfile = await db.UserProfile.findByPk(userId);
    const { nama, nip, jabatan, unit_kerja: unitKerja } = userProfile || {};

    if (!nama || !nip || !jabatan || !unitKerja) {
      const pesanPeringatan = '⚠️ Mohon lengkapi /profil Anda terlebih dahulu.\n\n'
        + 'Pastikan Anda telah mengatur:\n'
        + '• *Nama*: `/ubahnama <nama lengkap>`\n'
        + '• *NIP*: `/ubahnip <nomor NIP>`\n'
        + '• *Jabatan*: `/ubahjabatan <jabatan>`\n'
        + '• *Unit Kerja*: `/ubahunit <unit kerja>`\n\n'
        + 'Setelah profil lengkap, silakan kirim ulang laporan Anda.';

      await bot.sendMessage(chatId, pesanPeringatan, { parse_mode: 'Markdown' });
      return;
    }

    // Setelah cek profil: pendaftar perlu mengisi profil agar bisa dinilai admin.
    const denial = accessDenial(userProfile);
    if (denial) {
      await bot.sendMessage(chatId, denial);
      return;
    }

    if (!isAiEnabled(userProfile)) {
      await saveDirectly(msg, username, rawText, media);
      return;
    }

    const loadingMsg = await bot.sendMessage(chatId, '⏳ Memproses laporan...');
    let fileName = null;

    try {
      const memories = await getPromptMemories(userId);
      const { text, duration, usedAI, unclear } = await perbaikiDeskripsi(rawText, unitKerja, jabatan, { memories });

      // Ditolak sebelum unduh file dan upsert, sehingga draf sebelumnya tetap utuh.
      if (unclear) {
        logEvent({ event: 'ai_process', userId, action: 'unclear_description', status: 'info', durationMs: duration });
        await bot.editMessageText(
          '🤔 Deskripsi kegiatan belum jelas, jadi laporan belum dibuat.\n\n'
          + 'Tuliskan apa yang Anda kerjakan, misalnya:\n'
          + '• Memperbaiki jaringan internet di ruang rapat\n'
          + '• Menginput data pegawai ke aplikasi\n\n'
          + `Silakan kirim ulang${media ? ' foto/video beserta caption yang lebih jelas' : ''}.`,
          { chat_id: chatId, message_id: loadingMsg.message_id },
        );
        return;
      }

      const deskripsiAI = usedAI ? cleanDeskripsiAI(text) : null;

      logEvent({
        event: 'ai_process',
        userId,
        action: 'generate_description',
        status: usedAI ? 'success' : 'error',
        durationMs: duration || null,
      });

      if (media) fileName = await downloadMedia(userId, media);

      const previous = await db.PendingReport.findByPk(userId);
      const draftId = crypto.randomBytes(6).toString('hex');

      await db.PendingReport.upsert({
        user_id: userId,
        chat_id: chatId,
        message_id: loadingMsg.message_id,
        draft_id: draftId,
        message_date: new Date(msg.date * 1000),
        username,
        raw: rawText,
        deskripsi_ai: deskripsiAI,
        file_name: fileName,
        retry_count: 0,
        duration_ms: duration || null,
      });

      logEvent({ event: 'pending_report', userId, action: 'upsert', status: 'success' });

      // Draf lama digantikan: buang filenya dan matikan tombolnya.
      if (previous) {
        removeUpload(previous.file_name);
        await bot.editMessageText('↩️ Draf ini digantikan oleh laporan yang lebih baru dan tidak disimpan.', {
          chat_id: previous.chat_id,
          message_id: previous.message_id,
        }).catch(() => {});
      }

      const caption = generateCaption({
        mediaType: media?.type,
        deskripsi: deskripsiAI ?? rawText,
        retryCount: 0,
        duration,
        usedAI,
      });

      await bot.editMessageText(caption, {
        chat_id: chatId,
        message_id: loadingMsg.message_id,
        parse_mode: 'HTML',
        reply_markup: getReplyMarkup(draftId, { usedAI }),
      });
    } catch (err) {
      logEvent({
        event: 'laporan_submit',
        userId,
        action: 'process',
        status: 'error',
        error: err.message,
      });

      // Hapus file hanya jika belum tercatat sebagai bagian dari draf.
      const draft = await db.PendingReport.findByPk(userId).catch(() => null);
      if (fileName && draft?.file_name !== fileName) removeUpload(fileName);

      await bot.editMessageText('❌ Gagal memproses laporan. Silakan kirim ulang.', {
        chat_id: chatId,
        message_id: loadingMsg.message_id,
      });
    }
  }

  return async function (msg) {
    const chatId = msg.chat.id;

    if (msg.chat.type !== 'private') {
      const command = msg.text?.match(/^\/([^\s@]+)/)?.[1]?.toLowerCase();
      if (command && getCommandNames().includes(command)) {
        await bot.sendMessage(chatId, '🔒 Bot ini hanya melayani chat pribadi. Silakan kirim pesan langsung ke bot.');
      }
      return;
    }

    // Album = beberapa foto/video sekaligus; Telegram mengirimnya sebagai pesan terpisah.
    if (msg.media_group_id) {
      if (rejectedAlbums.has(msg.media_group_id)) return;
      rejectedAlbums.add(msg.media_group_id);
      setTimeout(() => rejectedAlbums.delete(msg.media_group_id), ALBUM_MEMORY_MS).unref();
      await bot.sendMessage(chatId, '❌ Satu laporan hanya boleh berisi 1 foto atau 1 video. Tidak ada yang disimpan. Silakan kirim ulang satu file saja beserta caption.');
      return;
    }

    // Balasan ke pesan "Edit laporan #id" bukan laporan baru.
    const repliedTo = msg.reply_to_message;
    const editId = repliedTo?.from?.is_bot ? repliedTo.text?.match(EDIT_PROMPT)?.[1] : null;
    if (editId && !msg.text?.startsWith('/')) {
      if (!msg.text) {
        await bot.sendMessage(chatId, '⚠️ Saat mengedit, balas dengan teks saja.');
        return;
      }
      await runForUser(msg.from.id, async () => {
        const { text, replyMarkup } = await editReport(msg.from.id, editId, msg.text);
        await bot.sendMessage(chatId, text, { parse_mode: 'HTML', reply_markup: replyMarkup });
      });
      return;
    }

    const media = extractMedia(msg);

    if (media?.type === 'unsupported') {
      await bot.sendMessage(chatId, '❌ Jenis lampiran ini tidak didukung. Kirim 1 foto atau 1 video (bukan sebagai file) beserta caption, atau teks saja.');
      return;
    }

    if (media && !msg.caption?.trim()) {
      await bot.sendMessage(chatId, '❌ Mohon sertakan *caption* saat mengirim foto/video. Caption akan digunakan sebagai deskripsi kegiatan.', {
        parse_mode: 'Markdown',
      });
      return;
    }

    if (media?.size > MAX_FILE_BYTES) {
      await bot.sendMessage(chatId, '❌ Ukuran file melebihi 20 MB. Mohon kirim file yang lebih kecil.');
      return;
    }

    const rawText = (msg.caption || msg.text)?.trim();

    if (!rawText || msg.text?.startsWith('/')) return;

    const suggestion = getCommandSuggestion(msg.text);
    if (suggestion) {
      await bot.sendMessage(chatId, `Mungkin maksud Anda *${suggestion}*?`, { parse_mode: 'Markdown' });
      return;
    }

    await runForUser(msg.from.id, () => processReport(msg, rawText, media));
  };
};
