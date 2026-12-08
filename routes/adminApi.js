const express = require('express');
const { adminAuth, generateKey } = require('../utils/apiAuth');
const adminPegawai = require('./adminPegawai');
const adminRekap = require('./adminRekap');
const adminUnit = require('./adminUnit');
const { recordAdminAction } = require('../utils/audit');
const { readPaging } = require('../utils/query');

const publicFields = (record) => ({
  id: record.id,
  name: record.name,
  prefix: record.prefix,
  created_at: record.createdAt,
  expires_at: record.expires_at ?? null,
  revoked_at: record.revoked_at ?? null,
  last_used_at: record.last_used_at ?? null,
});

/** API admin. Dipanggil oleh backend website admin, bukan dari browser. */
module.exports = (db, { storageUrl, ...authOptions }) => {
  const router = express.Router();
  router.use(adminAuth(authOptions), express.json({ limit: '10kb' }));
  router.use('/pegawai', adminPegawai(db, { storageUrl }));
  router.use('/units', adminUnit(db));
  router.use(adminRekap(db));

  router.get('/logs', async (req, res) => {
    const { page, limit } = readPaging(req.query);
    const { rows, count } = await db.AdminLog.findAndCountAll({
      order: [['id', 'DESC']], limit, offset: (page - 1) * limit,
    });
    res.json({
      data: rows.map((row) => ({
        id: row.id,
        waktu: row.createdAt,
        pelaku: row.actor,
        aksi: row.action,
        target: row.target,
        detail: row.detail ? JSON.parse(row.detail) : null,
      })),
      meta: { page, limit, total: count },
    });
  });

  router.get('/keys', async (req, res) => {
    const records = await db.ApiKey.findAll({ order: [['id', 'DESC']] });
    res.json({ data: records.map(publicFields) });
  });

  router.post('/keys', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 100) {
      return res.status(400).json({ error: '"name" wajib diisi, maksimal 100 karakter.' });
    }

    let expiresAt = null;
    if (req.body.expires_at != null) {
      expiresAt = new Date(req.body.expires_at);
      if (typeof req.body.expires_at !== 'string' || !(expiresAt > new Date())) {
        return res.status(400).json({ error: '"expires_at" harus tanggal ISO 8601 di masa depan.' });
      }
    }

    const { key, prefix, hash } = generateKey();
    const record = await db.ApiKey.create({ name, prefix, key_hash: hash, expires_at: expiresAt });
    await recordAdminAction(db, req, 'key_buat', record.id, { name });

    // Satu-satunya kesempatan key asli ditampilkan.
    return res.status(201).json({ data: { ...publicFields(record), key } });
  });

  router.delete('/keys/:id', async (req, res) => {
    const record = /^\d+$/.test(req.params.id) ? await db.ApiKey.findByPk(Number(req.params.id)) : null;
    if (!record) return res.status(404).json({ error: 'API key tidak ditemukan.' });

    // Dicabut, bukan dihapus, agar riwayatnya tetap ada.
    if (!record.revoked_at) await record.update({ revoked_at: new Date() });
    await recordAdminAction(db, req, 'key_cabut', record.id, { name: record.name });
    return res.json({ data: publicFields(record) });
  });

  return router;
};
