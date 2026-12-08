// Aturan isian profil, dipakai bersama oleh command bot dan API admin.
const { normalizeProfileInput } = require('./normalizeProfileInput');

const PROFILE_FIELDS = {
  nama: { label: 'Nama', maxLength: 150 },
  nip: {
    label: 'NIP',
    maxLength: 18,
    normalize: (value) => value.replace(/[\s.-]/g, ''),
    validate: (value) => (/^\d{18}$/.test(value) ? null : 'NIP harus terdiri dari 18 digit angka.'),
  },
  jabatan: { label: 'Jabatan', maxLength: 150 },
  unit_kerja: { label: 'Unit kerja', maxLength: 200 },
};

/** @returns {{value: string} | {error: string}} */
function cleanProfileValue(field, input) {
  const { label, maxLength, normalize, validate } = PROFILE_FIELDS[field];
  let value = typeof input === 'string' ? normalizeProfileInput(input) : '';
  if (!value) return { error: `${label} tidak boleh kosong.` };
  if (normalize) value = normalize(value);

  const error = validate?.(value)
    || (value.length > maxLength ? `${label} maksimal ${maxLength} karakter.` : null);
  return error ? { error } : { value };
}

module.exports = { PROFILE_FIELDS, cleanProfileValue };
