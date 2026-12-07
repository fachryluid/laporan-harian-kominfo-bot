const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

/** Nama acak (128-bit) agar URL publik tidak bisa ditebak. */
const createUploadName = (userId, ext) => `${userId}_${crypto.randomBytes(16).toString('hex')}${ext}`;

const uploadPath = (fileName) => path.join(UPLOADS_DIR, path.basename(fileName));

function removeUpload(fileName) {
  if (!fileName) return;
  fs.unlink(uploadPath(fileName), () => {});
}

module.exports = { UPLOADS_DIR, createUploadName, uploadPath, removeUpload };
