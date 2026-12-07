const { getCommandNames } = require('./commandLoader');

// Alias: kata yang mungkin diketik pengguna -> command sebenarnya.
const commandMap = {
  hapus: 'hapuslaporanterakhir',
  perintah: 'commands',
  mulai: 'start',
};

getCommandNames().forEach((cmd) => {
  if (!commandMap[cmd]) commandMap[cmd] = cmd;
});

const PERIOD_COMMANDS = ['unduh', 'monitoring'];

/**
 * Sugesti hanya untuk pesan yang jelas berupa command tanpa garis miring:
 * satu kata, atau "unduh/monitoring <Bulan Tahun>". Kalimat laporan tidak boleh tertahan.
 * @param {string} text
 * @returns {string|null}
 */
function getCommandSuggestion(text) {
  if (!text) return null;
  const [first, ...rest] = text.toLowerCase().trim().split(/\s+/);
  if (!Object.hasOwn(commandMap, first)) return null;

  const isPeriod = PERIOD_COMMANDS.includes(first) && /^\p{L}+ \d{4}$/u.test(rest.join(' '));
  if (rest.length && !isPeriod) return null;

  return `/${commandMap[first]}`;
}

module.exports = { getCommandSuggestion };
