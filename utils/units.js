const db = require('../models');
const { escapeHtml, truncate } = require('./helpers');

const listUnitNames = async () => (await db.Unit.findAll({ order: [['nama', 'ASC']] })).map((unit) => unit.nama);

/** Daftar pilihan untuk pesan bot (HTML). Kosong jika admin belum membuat daftar. */
function renderUnitChoices(names, command = 'ubahunit') {
  if (!names.length) return '';
  const lines = names.map((name) => `• <code>/${command} ${escapeHtml(name)}</code>`).join('\n');
  return `\n\nPilihan unit kerja (ketuk untuk menyalin):\n${truncate(lines, 3000)}`;
}

/** Selama daftar baku masih kosong, unit kerja boleh diisi bebas. */
async function resolveUnit(value) {
  const names = await listUnitNames();
  if (!names.length) return { value };

  const match = names.find((name) => name.toLowerCase() === value.toLowerCase());
  return match
    ? { value: match }
    : { error: `Unit kerja tidak ada dalam daftar.${renderUnitChoices(names)}` };
}

module.exports = { listUnitNames, renderUnitChoices, resolveUnit };
