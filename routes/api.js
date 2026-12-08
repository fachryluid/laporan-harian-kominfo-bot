const express = require('express');
const moment = require('moment');
const { apiKeyAuth } = require('../utils/apiAuth');
const { mediaTypeFromName } = require('../utils/media');
const {
  readParam, readDate, readPaging, dateRange,
} = require('../utils/query');

function parseListQuery(query) {
  return {
    from: readDate(query, 'dari', 'YYYY-MM-DD')?.startOf('day').toDate() ?? null,
    to: readDate(query, 'sampai', 'YYYY-MM-DD')?.endOf('day').toDate() ?? null,
    updatedSince: readDate(query, 'diperbarui_sejak', moment.ISO_8601)?.toDate() ?? null,
    nip: readParam(query, 'nip'),
    ...readPaging(query),
  };
}

const serializeReport = (report, profile, storageUrl) => ({
  id: report.id,
  waktu: report.createdAt,
  diperbarui: report.updatedAt,
  deskripsi: report.deskripsi_ai ?? report.deskripsi,
  deskripsi_asli: report.deskripsi,
  deskripsi_ai: report.deskripsi_ai,
  lampiran: report.foto
    ? { jenis: mediaTypeFromName(report.foto), url: `${storageUrl}/${report.foto}` }
    : null,
  pegawai: {
    id: String(report.user_id),
    nama: profile?.nama ?? null,
    nip: profile?.nip ?? null,
    jabatan: profile?.jabatan ?? null,
    unit_kerja: profile?.unit_kerja ?? null,
  },
});

/** API baca data pekerjaan harian untuk sistem lain. */
module.exports = (db, { storageUrl }) => {
  const router = express.Router();
  router.use(apiKeyAuth(db));

  router.get('/laporan', async (req, res) => {
    const filter = parseListQuery(req.query);
    const { Op } = db.Sequelize;
    const where = {};
    if (filter.from || filter.to) where.createdAt = dateRange(Op, filter.from, filter.to);
    if (filter.updatedSince) where.updatedAt = { [Op.gte]: filter.updatedSince };
    if (filter.nip) {
      const owners = await db.UserProfile.findAll({ where: { nip: filter.nip } });
      where.user_id = { [Op.in]: owners.map((owner) => owner.user_id) };
    }

    const { rows, count } = await db.Laporan.findAndCountAll({
      where,
      order: [['id', 'ASC']],
      limit: filter.limit,
      offset: (filter.page - 1) * filter.limit,
    });
    const profiles = await db.UserProfile.findAll({
      where: { user_id: { [Op.in]: [...new Set(rows.map((row) => row.user_id))] } },
    });
    const profileMap = new Map(profiles.map((profile) => [String(profile.user_id), profile]));

    return res.json({
      data: rows.map((row) => serializeReport(row, profileMap.get(String(row.user_id)), storageUrl)),
      meta: { page: filter.page, limit: filter.limit, total: count },
    });
  });

  return router;
};

module.exports.serializeReport = serializeReport;
