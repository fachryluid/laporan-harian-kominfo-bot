const db = require('../models');
const { commandRegex } = require('./commandRegex');
const { escapeHtml } = require('./helpers');
const { normalizeProfileInput } = require('./normalizeProfileInput');
const { runForUser } = require('./userQueue');

// Batas dibuat kecil agar prompt tetap ringkas (maks. sekitar 3.750 karakter per pengguna).
const MEMORY_TYPES = {
  gaya: {
    command: 'gaya',
    title: 'Gaya penulisan',
    maxItems: 5,
    maxLength: 150,
    example: 'Buat kalimat singkat tanpa menyebut nama dinas',
  },
  konteks: {
    command: 'ingat',
    title: 'Konteks kerja',
    maxItems: 10,
    maxLength: 300,
    example: 'SIMPEG adalah aplikasi kepegawaian yang saya kelola',
  },
};

const PRIVACY_NOTE = 'ℹ️ Memori ikut dikirim ke layanan AI. Jangan tulis data rahasia atau data pribadi.';

const listMemories = (userId) => db.UserMemory.findAll({
  where: { user_id: userId },
  order: [['id', 'ASC']],
});

/** Memori dalam bentuk siap pakai untuk prompt. */
async function getPromptMemories(userId) {
  const rows = await listMemories(userId);
  const pick = (jenis) => rows.filter((row) => row.jenis === jenis).map((row) => row.isi);
  return { gaya: pick('gaya'), konteks: pick('konteks') };
}

/** Menyimpan satu memori; mengembalikan pesan balasan (HTML). */
function addMemory(userId, jenis, input) {
  const type = MEMORY_TYPES[jenis];
  const isi = normalizeProfileInput(input);

  if (!isi) {
    return Promise.resolve(`⚠️ Tuliskan isinya. Contoh:\n<code>/${type.command} ${escapeHtml(type.example)}</code>`);
  }
  if (isi.length > type.maxLength) {
    return Promise.resolve(`⚠️ Maksimal ${type.maxLength} karakter (tulisan Anda ${isi.length}).`);
  }

  // Berurutan per pengguna agar batas jumlah tidak terlampaui oleh pesan beruntun.
  return runForUser(userId, async () => {
    const rows = await db.UserMemory.findAll({ where: { user_id: userId, jenis } });

    if (rows.some((row) => row.isi.toLowerCase() === isi.toLowerCase())) {
      return 'ℹ️ Memori tersebut sudah tersimpan.';
    }
    if (rows.length >= type.maxItems) {
      return `⚠️ ${type.title} sudah penuh (${type.maxItems} butir). Hapus salah satu lewat /memori.`;
    }

    await db.UserMemory.create({ user_id: userId, jenis, isi });
    return `✅ ${type.title} disimpan (${rows.length + 1}/${type.maxItems}).\n\n${PRIVACY_NOTE}`;
  });
}

function registerMemoryCommand(bot, jenis) {
  bot.onText(commandRegex(MEMORY_TYPES[jenis].command), async (msg, match) => {
    const reply = await addMemory(msg.from.id, jenis, match[1]);
    await bot.sendMessage(msg.chat.id, reply, { parse_mode: 'HTML' });
  });
}

/** Daftar memori bernomor beserta tombol hapus per butir. */
function renderMemories(rows) {
  if (!rows.length) {
    const examples = Object.values(MEMORY_TYPES)
      .map((type) => `<code>/${type.command} ${escapeHtml(type.example)}</code>`)
      .join('\n');
    return { text: `🧠 Belum ada memori. Contoh cara menambah:\n${examples}`, replyMarkup: { inline_keyboard: [] } };
  }

  let number = 0;
  const buttons = [];
  const sections = Object.entries(MEMORY_TYPES).map(([jenis, type]) => {
    const items = rows.filter((row) => row.jenis === jenis).map((row) => {
      number += 1;
      buttons.push({ text: `🗑️ ${number}`, callback_data: `memori:del:${row.id}` });
      return `${number}. ${escapeHtml(row.isi)}`;
    });
    return `<b>${type.title}</b> (${items.length}/${type.maxItems})\n${items.join('\n') || '<i>Belum ada</i>'}`;
  });

  const keyboard = [];
  for (let i = 0; i < buttons.length; i += 4) keyboard.push(buttons.slice(i, i + 4));

  return {
    text: `🧠 <b>Memori Anda</b>\n\n${sections.join('\n\n')}\n\nTekan nomor untuk menghapus.`,
    replyMarkup: { inline_keyboard: keyboard },
  };
}

module.exports = {
  MEMORY_TYPES,
  listMemories,
  getPromptMemories,
  addMemory,
  registerMemoryCommand,
  renderMemories,
};
