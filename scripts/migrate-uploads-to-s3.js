// Menyalin isi folder uploads/ ke S3. File lokal tidak dihapus; aman dijalankan berulang.
// Pakai: npm run storage:migrate -- --dry-run
require('dotenv').config();
const fs = require('fs');
const { UPLOADS_DIR, uploadPath, getS3Store } = require('../utils/uploads');

async function migrate({ store, files, sizeOf, filePath, dryRun = false, log = console.log }) {
  const result = { uploaded: 0, skipped: 0, failed: 0 };

  for (const fileName of files) {
    try {
      const localSize = sizeOf(fileName);
      if (await store.size(fileName) === localSize) {
        result.skipped += 1;
        continue;
      }
      if (!dryRun) {
        await store.put(fileName, filePath(fileName));
        if (await store.size(fileName) !== localSize) throw new Error('ukuran di S3 tidak sama');
      }
      result.uploaded += 1;
      log(`${dryRun ? '[dry-run] ' : ''}diunggah: ${fileName}`);
    } catch (err) {
      result.failed += 1;
      log(`GAGAL: ${fileName} (${err.name}: ${err.message})`);
    }
  }

  return result;
}

module.exports = { migrate };

if (require.main === module) {
  const store = getS3Store();
  if (!store) {
    console.error('Set STORAGE_DRIVER=s3 beserta variabel S3_* terlebih dahulu.');
    process.exit(1);
  }

  const files = fs.readdirSync(UPLOADS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name);

  migrate({
    store,
    files,
    sizeOf: (name) => fs.statSync(uploadPath(name)).size,
    filePath: uploadPath,
    dryRun: process.argv.includes('--dry-run'),
  }).then((result) => {
    console.log(`Selesai. Diunggah: ${result.uploaded}, sudah ada: ${result.skipped}, gagal: ${result.failed}`);
    process.exit(result.failed ? 1 : 0);
  });
}
