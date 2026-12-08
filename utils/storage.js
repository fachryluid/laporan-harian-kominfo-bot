const fs = require('fs');
const path = require('path');

const CONTENT_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.3gp': 'video/3gpp',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
};

const contentTypeFor = (fileName) => CONTENT_TYPES[path.extname(fileName).toLowerCase()]
  || 'application/octet-stream';

/** Konfigurasi dari env. Salah konfigurasi menggagalkan startup, bukan diam-diam memakai disk lokal. */
function readStorageConfig(env = process.env) {
  const driver = (env.STORAGE_DRIVER || 'local').toLowerCase();
  if (driver === 'local') return { driver };
  if (driver !== 's3') throw new Error(`STORAGE_DRIVER tidak dikenal: ${driver}`);
  if (!env.S3_BUCKET) throw new Error('S3_BUCKET wajib diisi jika STORAGE_DRIVER=s3.');
  if (Boolean(env.S3_ACCESS_KEY_ID) !== Boolean(env.S3_SECRET_ACCESS_KEY)) {
    throw new Error('S3_ACCESS_KEY_ID dan S3_SECRET_ACCESS_KEY harus diisi berpasangan.');
  }

  return {
    driver,
    bucket: env.S3_BUCKET,
    prefix: env.S3_PREFIX || '',
    region: env.S3_REGION || 'us-east-1',
    endpoint: env.S3_ENDPOINT || undefined,
    forcePathStyle: env.S3_FORCE_PATH_STYLE === 'true',
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  };
}

/** Operasi objek S3 (AWS, MinIO, dan layanan kompatibel lain). */
function createS3Store(config, client) {
  const sdk = require('@aws-sdk/client-s3');
  const s3 = client || new sdk.S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle,
    // Checksum tambahan ditolak sebagian layanan kompatibel S3.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    ...(config.accessKeyId && {
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    }),
  });
  const target = (fileName) => ({ Bucket: config.bucket, Key: `${config.prefix}${path.basename(fileName)}` });

  return {
    async put(fileName, filePath) {
      await s3.send(new sdk.PutObjectCommand({
        ...target(fileName),
        Body: await fs.promises.readFile(filePath), // maks. 20 MB (batas Telegram)
        ContentType: contentTypeFor(fileName),
      }));
    },
    get: (fileName, range) => s3.send(new sdk.GetObjectCommand({ ...target(fileName), Range: range })),
    async size(fileName) {
      try {
        return (await s3.send(new sdk.HeadObjectCommand(target(fileName)))).ContentLength;
      } catch (err) {
        if (err.$metadata?.httpStatusCode === 404) return null;
        throw err;
      }
    },
    remove: (fileName) => s3.send(new sdk.DeleteObjectCommand(target(fileName))),
  };
}

module.exports = { readStorageConfig, createS3Store, contentTypeFor };
