// Status pegawai: 'aktif', 'menunggu', 'nonaktif'. Kosong = belum pernah ditetapkan admin.
const STATUSES = ['aktif', 'menunggu', 'nonaktif'];

const requiresApproval = () => process.env.REQUIRE_APPROVAL === 'true';

const effectiveStatus = (profile) => profile?.status || (requiresApproval() ? 'menunggu' : 'aktif');

const DENIED_TEXT = {
  menunggu: '⏳ Pendaftaran Anda menunggu persetujuan admin. Laporan belum bisa disimpan.',
  nonaktif: '⛔ Akun Anda dinonaktifkan. Hubungi admin jika ini keliru.',
};

/** Pesan penolakan untuk membuat/mengubah laporan, atau null jika diizinkan. */
const accessDenial = (profile) => DENIED_TEXT[effectiveStatus(profile)] || null;

module.exports = { STATUSES, requiresApproval, effectiveStatus, accessDenial };
