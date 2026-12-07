/**
 * Menentukan sesi jam kerja berdasarkan waktu kegiatan.
 * @param {import('moment').Moment} dateTime
 * @returns {string} Rentang sesi, atau jam asli jika di luar jam kerja.
 */
function getSesiJamKerja(dateTime) {
  const day = dateTime.day(); // 0 = Minggu
  const at = (hour, minute) => dateTime.clone().set({ hour, minute, second: 0, millisecond: 0 });

  let sessions = [];
  if (day >= 1 && day <= 4) {
    sessions = [[at(7, 30), at(12, 0), '07:30 s.d 12:00'], [at(13, 0), at(16, 0), '13:00 s.d 16:00']];
  } else if (day === 5) {
    sessions = [[at(7, 30), at(11, 30), '07:30 s.d 11:30'], [at(13, 0), at(16, 30), '13:00 s.d 16:30']];
  }

  const session = sessions.find(([start, end]) => dateTime.isBetween(start, end, null, '[]'));
  return session ? session[2] : dateTime.format('HH:mm');
}

module.exports = { getSesiJamKerja };
