const express = require('express');
const moment = require('moment');
const { loadEmployees } = require('../utils/employees');
const { QueryError, readParam, readDate } = require('../utils/query');

const MAX_DAYS = 366;

function readPeriod(query, defaultStart) {
  const from = (readDate(query, 'dari', 'YYYY-MM-DD') || defaultStart()).startOf('day');
  const to = (readDate(query, 'sampai', 'YYYY-MM-DD') || moment()).endOf('day');
  if (to.isBefore(from)) throw new QueryError('"sampai" tidak boleh sebelum "dari".');
  if (to.diff(from, 'days') >= MAX_DAYS) throw new QueryError(`Rentang maksimal ${MAX_DAYS} hari.`);
  return { from, to };
}

/** Pantauan: siapa belum melapor dan ringkasan dashboard. */
module.exports = (db) => {
  const router = express.Router();

  const reportsIn = ({ from, to }) => db.Laporan.findAll({
    where: { createdAt: { [db.Sequelize.Op.between]: [from.toDate(), to.toDate()] } },
    attributes: ['user_id', 'createdAt', 'deskripsi_ai', 'foto'],
  });

  const periodMeta = ({ from, to }) => ({ dari: from.format('YYYY-MM-DD'), sampai: to.format('YYYY-MM-DD') });

  router.get('/belum-melapor', async (req, res) => {
    const period = readPeriod(req.query, () => moment());
    const unit = readParam(req.query, 'unit')?.toLowerCase();
    const reported = new Set((await reportsIn(period)).map((row) => String(row.user_id)));

    // Hanya pegawai aktif yang sudah mengisi nama di bot.
    const expected = (await loadEmployees(db)).filter((item) => (
      item.status === 'aktif' && item.nama && (!unit || item.unit_kerja?.toLowerCase() === unit)
    ));
    const data = expected.filter((item) => !reported.has(item.id));

    res.json({ data, meta: { ...periodMeta(period), total: data.length, total_pegawai: expected.length } });
  });

  router.get('/rekap', async (req, res) => {
    const period = readPeriod(req.query, () => moment().startOf('month'));
    const [rows, employees] = await Promise.all([reportsIn(period), loadEmployees(db)]);
    const byId = new Map(employees.map((item) => [item.id, item]));

    const days = new Map();
    const units = new Map();
    const reporters = new Set();
    const group = (map, key) => {
      if (!map.has(key)) map.set(key, { laporan: 0, users: new Set() });
      return map.get(key);
    };

    for (const row of rows) {
      const id = String(row.user_id);
      reporters.add(id);
      for (const entry of [
        group(days, moment(row.createdAt).format('YYYY-MM-DD')),
        group(units, byId.get(id)?.unit_kerja || '(tidak diisi)'),
      ]) {
        entry.laporan += 1;
        entry.users.add(id);
      }
    }

    const toList = (map, name) => [...map]
      .sort(([a], [b]) => a.localeCompare(b, 'id'))
      .map(([key, entry]) => ({ [name]: key, laporan: entry.laporan, pegawai: entry.users.size }));

    res.json({
      data: {
        total_laporan: rows.length,
        pegawai_terdaftar: employees.length,
        pegawai_menunggu: employees.filter((item) => item.status === 'menunggu').length,
        pegawai_melapor: reporters.size,
        laporan_dengan_ai: rows.filter((row) => row.deskripsi_ai).length,
        laporan_dengan_lampiran: rows.filter((row) => row.foto).length,
        harian: toList(days, 'tanggal'),
        per_unit: toList(units, 'unit_kerja'),
      },
      meta: periodMeta(period),
    });
  });

  return router;
};
