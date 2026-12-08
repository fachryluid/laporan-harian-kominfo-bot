const express = require('express');
const adminApi = require('./adminApi');
const publicApi = require('./api');
const { logEvent } = require('../utils/logger');

/** Seluruh endpoint /api. Sengaja tanpa CORS: hanya untuk pemanggilan server-ke-server. */
module.exports = (db, { adminToken, adminAllowedIps, storageUrl }) => {
  const router = express.Router();

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.use('/admin', adminApi(db, { token: adminToken, allowedIps: adminAllowedIps }));
  router.use('/v1', publicApi(db, { storageUrl }));
  router.use((req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));

  router.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) logEvent({ event: 'api', action: req.path, status: 'error', error: err.message });
    return res.status(status).json({ error: status === 500 ? 'Terjadi kesalahan server.' : 'Permintaan tidak valid.' });
  });

  return router;
};
