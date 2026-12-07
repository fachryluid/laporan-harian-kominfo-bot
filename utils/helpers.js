const { execSync } = require('child_process');

const PREVIEW_LIMIT = 3500;
const LABEL_PREFIX = /^(hasil( perbaikan)?|perbaikan|deskripsi|kalimat( final)?|output|jawaban)\s*:\s*/i;

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

const truncate = (text, limit) => (text.length > limit ? `${text.slice(0, limit)}...` : text);

const getReplyMarkup = (draftId, { usedAI = true } = {}) => {
  const button = (text, action) => ({ text, callback_data: `laporan:${action}:${draftId}` });
  const buttons = usedAI
    ? [button('✅ Simpan', 'simpan'), button('✅ Asli', 'simpan_asli'), button('♻️ Ulangi', 'ulang')]
    : [button('✅ Simpan', 'simpan_asli'), button('♻️ Coba AI', 'ulang')];

  return { inline_keyboard: [[...buttons, button('❌ Batal', 'batal')]] };
};

const MEDIA_LABELS = { photo: '🖼️ Foto terlampir', video: '🎬 Video terlampir' };

/** Menghasilkan pesan pratinjau draf (parse_mode HTML). */
const generateCaption = ({ mediaType, deskripsi, retryCount, duration, usedAI = true }) => {
  const retryNote = retryCount ? ` (Ulangi: ${retryCount})` : '';
  const title = usedAI
    ? `💬 <b>Deskripsi yang sudah diperbaiki${retryNote}:</b>`
    : `⚠️ <b>AI sedang tidak tersedia. Teks asli Anda yang akan disimpan${retryNote}:</b>`;
  const media = MEDIA_LABELS[mediaType] ? `${MEDIA_LABELS[mediaType]}\n\n` : '';
  const durationText = usedAI && duration
    ? `\n\n⏱️ <i>Diproses dalam ${(duration / 1000).toFixed(2)} detik</i>`
    : '';

  return `${media}${title}\n\n${escapeHtml(truncate(deskripsi, PREVIEW_LIMIT))}${durationText}`;
};

const cleanDeskripsiAI = (text) => {
  if (!text) return '';

  let cleaned = text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    // Hanya buang label pembuka yang dikenal, bukan semua teks sebelum titik dua.
    .replace(LABEL_PREFIX, '')
    .replace(/^["“]([\s\S]*)["”]$/, '$1')
    .replace(LABEL_PREFIX, '')
    .replace(/\s+/g, ' ')
    .replace(/ ([,;!?])/g, '$1')
    .replace(/ ([.:])(?= |$)/g, '$1')
    // Titik dan titik dua dibiarkan agar domain, angka, dan jam tidak terpecah.
    .replace(/([,;!?])(?=\p{L})/gu, '$1 ')
    .trim();

  if (cleaned && /^[a-z]/.test(cleaned)) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  return cleaned;
};

const getLatestGitTag = () => {
  try {
    return execSync('git describe --tags --abbrev=0').toString().trim();
  } catch {
    return 'v1.0.0';
  }
};

module.exports = {
  escapeHtml,
  truncate,
  getReplyMarkup,
  generateCaption,
  cleanDeskripsiAI,
  getLatestGitTag,
};
