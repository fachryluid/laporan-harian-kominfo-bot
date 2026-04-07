const { execSync } = require('child_process');

exports.getReplyMarkup = () => ({
  inline_keyboard: [[
    { text: '✅ Simpan', callback_data: 'laporan:simpan' },
    { text: '✅ Asli', callback_data: 'laporan:simpan_asli' },
    { text: '♻️ Ulangi', callback_data: 'laporan:ulang' },
    { text: '❌ Batal', callback_data: 'laporan:batal' },
  ]],
});

exports.generateCaption = ({ fileName, deskripsi, retryCount, duration }) => {
  const retryNote = retryCount ? ` (Ulangi: ${retryCount})` : '';
  const durationText = duration ? `\n\n⏱️ _Diproses dalam ${(duration / 1000).toFixed(2)} detik_` : '';

  let caption = `💬 *Deskripsi yang sudah diperbaiki${retryNote}:*\n\n${deskripsi}`;

  if (fileName) {
    caption = `🖼️ Foto: Klik untuk lihat\n\n${caption}`;
  }

  return caption + durationText;
};

exports.cleanDeskripsiAI = (text) => {
  if (!text) return '';

  let cleaned = text
    .trim()
    .replace(/^["“]|["”]$/g, '')
    .replace(/^.*?:\s*/i, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,.;:!?])([^\s])/g, '$1 $2')
    .trim();

  if (cleaned && /^[a-z]/.test(cleaned)) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  return cleaned;
};

exports.getLatestGitTag = () => {
  try {
    return execSync('git describe --tags --abbrev=0').toString().trim();
  } catch (e) {
    return 'v1.0.0';
  }
};
