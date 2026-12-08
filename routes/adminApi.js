const express = require('express');
const { adminAuth, generateKey } = require('../utils/apiAuth');
const { logEvent } = require('../utils/logger');

const publicFields = (record) => ({
  id: record.id,
  name: record.name,
  prefix: record.prefix,
  created_at: record.createdAt,
  expires_at: record.expires_at ?? null,
  revoked_at: record.revoked_at ?? null,
  last_used_at: record.last_used_at ?? null,
});

/** Manajemen API key. Dipanggil oleh backend website admin, bukan dari browser. */
module.exports = (db, authOptions) => {
  const router = express.Router();
  router.use(adminAuth(authOptions), express.json({ limit: '10kb' }));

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
    logEvent({ event: 'admin_api', action: 'key_create', status: 'success', extra: { id: record.id } });

    // Satu-satunya kesempatan key asli ditampilkan.
    return res.status(201).json({ data: { ...publicFields(record), key } });
  });

  router.delete('/keys/:id', async (req, res) => {
    const record = /^\d+$/.test(req.params.id) ? await db.ApiKey.findByPk(Number(req.params.id)) : null;
    if (!record) return res.status(404).json({ error: 'API key tidak ditemukan.' });

    // Dicabut, bukan dihapus, agar riwayatnya tetap ada.
    if (!record.revoked_at) await record.update({ revoked_at: new Date() });
    logEvent({ event: 'admin_api', action: 'key_revoke', status: 'success', extra: { id: record.id } });
    return res.json({ data: publicFields(record) });
  });

  return router;
};
