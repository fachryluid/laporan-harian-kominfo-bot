const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { pipeline } = require('stream');
const { readStorageConfig, createS3Store, contentTypeFor } = require('./storage');
const { logEvent } = require('./logger');

// Penyimpanan utama untuk driver lokal; tempat singgah unduhan untuk driver s3.
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

/** Nama acak (128-bit) agar URL publik tidak bisa ditebak. */
const createUploadName = (userId, ext) => `${userId}_${crypto.randomBytes(16).toString('hex')}${ext}`;

const uploadPath = (fileName) => path.join(UPLOADS_DIR, path.basename(fileName));

let s3Store;
function getS3Store() {
  if (s3Store === undefined) {
    const config = readStorageConfig();
    s3Store = config.driver === 's3' ? createS3Store(config) : null;
  }
  return s3Store;
}

const removeLocal = (fileName) => fs.promises.unlink(uploadPath(fileName)).catch(() => {});

/** Memindahkan file yang sudah diunduh ke penyimpanan aktif. */
async function storeUpload(fileName, store = getS3Store()) {
  if (!store) return;
  try {
    await store.put(fileName, uploadPath(fileName));
  } finally {
    await removeLocal(fileName);
  }
}

async function removeUpload(fileName, store = getS3Store()) {
  if (!fileName) return;
  await removeLocal(fileName);
  if (!store) return;
  try {
    await store.remove(fileName);
  } catch (err) {
    logEvent({ event: 'storage', action: 'remove', status: 'error', error: err.message });
  }
}

/** Menyajikan /uploads/<nama> dari S3 agar tautan lama tetap berlaku dan bucket tetap privat. */
function serveFromS3(store) {
  return async (req, res, next) => {
    const fileName = req.params.name;
    if (fileName !== path.basename(fileName)) return next();

    let object;
    try {
      object = await store.get(fileName, req.get('range'));
    } catch (err) {
      const status = err.$metadata?.httpStatusCode;
      if (status === 404) return next();
      if (status === 416) return res.sendStatus(416);
      logEvent({ event: 'storage', action: 'get', status: 'error', error: err.message });
      return res.sendStatus(502);
    }

    res.status(object.ContentRange ? 206 : 200);
    res.set('Content-Type', contentTypeFor(fileName));
    res.set('Accept-Ranges', 'bytes');
    if (object.ContentLength !== undefined) res.set('Content-Length', String(object.ContentLength));
    if (object.ContentRange) res.set('Content-Range', object.ContentRange);
    return pipeline(object.Body, res, () => {});
  };
}

module.exports = {
  UPLOADS_DIR, createUploadName, uploadPath, storeUpload, removeUpload, getS3Store, serveFromS3,
};
