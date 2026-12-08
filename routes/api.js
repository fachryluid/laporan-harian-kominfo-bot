const express = require('express');
const moment = require('moment');
const { apiKeyAuth } = require('../utils/apiAuth');
const { mediaTypeFromName } = require('../utils/media');

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 500;

class QueryError extends Error {}

function readParam(query, name) {
  const value = query[name];
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string') throw new QueryError(`Parameter "${name}" hanya boleh diisi sekali.`);
  return value;
}

function readDate(query, name, format) {
  const value = readParam(query, name);
  if (value === null) return null;
  const parsed = moment(value, format, true);
  if (!parsed.isValid()) throw new QueryError(`Format "${name}" tidak valid.`);
  return parsed;
}

function readInt(query, name, fallback, max) {
  const value = readParam(query, name);
  if (value === null) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > max) {
    throw new QueryError(`"${name}" harus bilangan 1 s.d ${max}.`);
  }
  return number;
}

function parseListQuery(query) {
  return {
    from: readDate(query, 'dari', 'YYYY-MM-DD')?.startOf('day').toDate() ?? null,
    to: readDate(query, 'sampai', 'YYYY-MM-DD')?.endOf('day').toDate() ?? null,
    updatedSince: readDate(query, 'diperbarui_sejak', moment.ISO_8601)?.toDate() ?? null,
    nip: readParam(query, 'nip'),
    page: readInt(query, 'page', 1, 1000000),
    limit: readInt(query, 'limit', DEFAULT_LIMIT, MAX_LIMIT),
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
    let filter;
    try {
      filter = parseListQuery(req.query);
    } catch (err) {
      if (err instanceof QueryError) return res.status(400).json({ error: err.message });
      throw err;
    }

    const { Op } = db.Sequelize;
    const where = {};
    if (filter.from || filter.to) {
      where.createdAt = {
        ...(filter.from && { [Op.gte]: filter.from }),
        ...(filter.to && { [Op.lte]: filter.to }),
      };
    }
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
