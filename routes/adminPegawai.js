const express = require('express');
const moment = require('moment');
const { serializeReport } = require('./api');
const { loadEmployees } = require('../utils/employees');
const { buildLaporanWorkbook } = require('../utils/exportLaporan');
const { recordAdminAction } = require('../utils/audit');
const { STATUSES, effectiveStatus } = require('../utils/access');
const { PROFILE_FIELDS, cleanProfileValue } = require('../utils/profileFields');
const {
  QueryError, readParam, readDate, readPaging, dateRange,
} = require('../utils/query');

/** Daftar, detail, laporan, Excel, koreksi profil, dan status pegawai. */
module.exports = (db, { storageUrl }) => {
  const router = express.Router();

  const findProfile = async (req, res) => {
    const { id } = req.params;
    const profile = /^\d{1,19}$/.test(id) ? await db.UserProfile.findByPk(id) : null;
    if (!profile) res.status(404).json({ error: 'Pegawai tidak ditemukan.' });
    return profile;
  };

  const findEmployee = async (id) => (await loadEmployees(db)).find((item) => item.id === String(id));

  router.get('/', async (req, res) => {
    const search = readParam(req.query, 'q')?.toLowerCase();
    const unit = readParam(req.query, 'unit')?.toLowerCase();
    const status = readParam(req.query, 'status');
    if (status && !STATUSES.includes(status)) throw new QueryError(`"status" harus salah satu: ${STATUSES.join(', ')}.`);
    const { page, limit } = readPaging(req.query);

    const matches = (await loadEmployees(db)).filter((item) => (
      (!search || `${item.nama || ''} ${item.nip || ''}`.toLowerCase().includes(search))
      && (!unit || item.unit_kerja?.toLowerCase() === unit)
      && (!status || item.status === status)
    ));

    res.json({
      data: matches.slice((page - 1) * limit, page * limit),
      meta: { page, limit, total: matches.length },
    });
  });

  router.get('/:id', async (req, res) => {
    if (!await findProfile(req, res)) return;
    res.json({ data: await findEmployee(req.params.id) });
  });

  router.get('/:id/laporan', async (req, res) => {
    const from = readDate(req.query, 'dari', 'YYYY-MM-DD')?.startOf('day').toDate();
    const to = readDate(req.query, 'sampai', 'YYYY-MM-DD')?.endOf('day').toDate();
    const { page, limit } = readPaging(req.query);
    const profile = await findProfile(req, res);
    if (!profile) return;

    const where = { user_id: profile.user_id };
    if (from || to) where.createdAt = dateRange(db.Sequelize.Op, from, to);

    const { rows, count } = await db.Laporan.findAndCountAll({
      where,
      order: [['createdAt', 'DESC'], ['id', 'DESC']],
      limit,
      offset: (page - 1) * limit,
    });
    res.json({
      data: rows.map((row) => serializeReport(row, profile, storageUrl)),
      meta: { page, limit, total: count },
    });
  });

  router.get('/:id/excel', async (req, res) => {
    const month = readDate(req.query, 'bulan', 'YYYY-MM') || moment();
    const profile = await findProfile(req, res);
    if (!profile) return;

    const range = [month.clone().startOf('month').toDate(), month.clone().endOf('month').toDate()];
    const laporan = await db.Laporan.findAll({
      where: { user_id: profile.user_id, createdAt: { [db.Sequelize.Op.between]: range } },
      order: [['createdAt', 'ASC']],
    });
    if (!laporan.length) {
      res.status(404).json({ error: 'Tidak ada laporan pada bulan tersebut.' });
      return;
    }

    const workbook = buildLaporanWorkbook({
      userProfile: profile, laporan, username: String(profile.user_id), storageUrl,
    });
    const buffer = await workbook.xlsx.writeBuffer();
    res.attachment(`laporan_${profile.user_id}_${month.format('YYYY-MM')}.xlsx`);
    res.send(Buffer.from(buffer));
  });

  router.patch('/:id', async (req, res) => {
    const input = req.body && typeof req.body === 'object' ? req.body : {};
    const fields = Object.keys(input);
    if (!fields.length || fields.some((field) => !Object.hasOwn(PROFILE_FIELDS, field))) {
      throw new QueryError(`Isi minimal satu dari: ${Object.keys(PROFILE_FIELDS).join(', ')}.`);
    }

    const changes = {};
    for (const field of fields) {
      const { value, error } = cleanProfileValue(field, input[field]);
      if (error) throw new QueryError(error);
      changes[field] = value;
    }

    const profile = await findProfile(req, res);
    if (!profile) return;

    if (changes.unit_kerja) {
      const names = (await db.Unit.findAll()).map((item) => item.nama);
      if (names.length) {
        const match = names.find((name) => name.toLowerCase() === changes.unit_kerja.toLowerCase());
        if (!match) throw new QueryError('Unit kerja tidak ada dalam daftar.');
        changes.unit_kerja = match;
      }
    }

    const before = Object.fromEntries(fields.map((field) => [field, profile[field] ?? null]));
    await profile.update(changes);
    await recordAdminAction(db, req, 'pegawai_ubah', profile.user_id, { sebelum: before, sesudah: changes });
    res.json({ data: await findEmployee(profile.user_id) });
  });

  router.put('/:id/status', async (req, res) => {
    const status = req.body?.status;
    if (!STATUSES.includes(status)) throw new QueryError(`"status" harus salah satu: ${STATUSES.join(', ')}.`);
    const profile = await findProfile(req, res);
    if (!profile) return;

    const before = effectiveStatus(profile);
    await profile.update({ status });
    await recordAdminAction(db, req, 'pegawai_status', profile.user_id, { sebelum: before, sesudah: status });
    res.json({ data: await findEmployee(profile.user_id) });
  });

  return router;
};
