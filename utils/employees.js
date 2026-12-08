const { effectiveStatus } = require('./access');

const isComplete = (profile) => ['nama', 'nip', 'jabatan', 'unit_kerja'].every((field) => profile[field]?.trim());

// Preferensi AI dan memori sengaja tidak ikut: itu catatan pribadi pegawai.
const serializeEmployee = (profile, stats) => ({
  id: String(profile.user_id),
  nama: profile.nama ?? null,
  nip: profile.nip ?? null,
  jabatan: profile.jabatan ?? null,
  unit_kerja: profile.unit_kerja ?? null,
  status: effectiveStatus(profile),
  profil_lengkap: isComplete(profile),
  jumlah_laporan: Number(stats?.jumlah || 0),
  terakhir_melapor: stats?.terakhir ? new Date(stats.terakhir).toISOString() : null,
});

/** Semua pegawai beserta jumlah laporannya, urut nama. Skala satu instansi, jadi diolah di memori. */
async function loadEmployees(db) {
  const { fn, col } = db.Sequelize;
  const [profiles, stats] = await Promise.all([
    db.UserProfile.findAll(),
    db.Laporan.findAll({
      attributes: ['user_id', [fn('COUNT', col('id')), 'jumlah'], [fn('MAX', col('createdAt')), 'terakhir']],
      group: ['user_id'],
      raw: true,
    }),
  ]);
  const statsMap = new Map(stats.map((row) => [String(row.user_id), row]));

  return profiles
    .map((profile) => serializeEmployee(profile, statsMap.get(String(profile.user_id))))
    .sort((a, b) => (a.nama || '').localeCompare(b.nama || '', 'id'));
}

module.exports = { loadEmployees };
