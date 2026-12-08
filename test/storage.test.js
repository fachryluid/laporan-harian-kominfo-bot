const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const http = require('node:http');
const express = require('express');
const { readStorageConfig, createS3Store } = require('../utils/storage');
const { createUploadName, uploadPath, storeUpload, serveFromS3, UPLOADS_DIR } = require('../utils/uploads');
const { migrate } = require('../scripts/migrate-uploads-to-s3');

test('konfigurasi penyimpanan', () => {
  assert.strictEqual(readStorageConfig({}).driver, 'local');
  assert.throws(() => readStorageConfig({ STORAGE_DRIVER: 's3' }), /S3_BUCKET/);
  assert.throws(() => readStorageConfig({ STORAGE_DRIVER: 'ftp' }), /tidak dikenal/);
  assert.throws(() => readStorageConfig({ STORAGE_DRIVER: 's3', S3_BUCKET: 'b', S3_ACCESS_KEY_ID: 'x' }), /berpasangan/);
});

// Server tiruan agar permintaan SDK yang sebenarnya ikut teruji.
async function fakeS3(t) {
  const objects = new Map();
  const server = http.createServer((req, res) => {
    const key = new URL(req.url, 'http://x').pathname;
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      if (req.method === 'PUT') {
        objects.set(key, Buffer.concat(chunks));
        return res.end();
      }
      if (req.method === 'DELETE') {
        objects.delete(key);
        res.statusCode = 204;
        return res.end();
      }
      const body = objects.get(key);
      if (!body) {
        res.statusCode = 404;
        return res.end('<Error><Code>NoSuchKey</Code></Error>');
      }
      const range = req.headers.range?.match(/bytes=(\d+)-(\d+)/);
      const part = range ? body.subarray(Number(range[1]), Number(range[2]) + 1) : body;
      if (range) {
        res.statusCode = 206;
        res.setHeader('content-range', `bytes ${range[1]}-${range[2]}/${body.length}`);
      }
      res.setHeader('content-length', part.length);
      return res.end(req.method === 'HEAD' ? undefined : part);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());

  const store = createS3Store(readStorageConfig({
    STORAGE_DRIVER: 's3',
    S3_BUCKET: 'bucket',
    S3_PREFIX: 'laporan/',
    S3_ENDPOINT: `http://127.0.0.1:${server.address().port}`,
    S3_FORCE_PATH_STYLE: 'true',
    S3_ACCESS_KEY_ID: 'test',
    S3_SECRET_ACCESS_KEY: 'test',
  }));
  return { store, objects };
}

function localFile(t, content) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const name = createUploadName('test', '.mp4');
  fs.writeFileSync(uploadPath(name), content);
  t.after(() => fs.rmSync(uploadPath(name), { force: true }));
  return name;
}

test('unggah, sajikan (termasuk sebagian), lalu hapus', async (t) => {
  const { store, objects } = await fakeS3(t);
  const name = localFile(t, '0123456789');

  await storeUpload(name, store);
  assert.ok(!fs.existsSync(uploadPath(name)));
  assert.strictEqual(objects.get(`/bucket/laporan/${name}`).toString(), '0123456789');

  const app = express();
  app.get('/uploads/:name', serveFromS3(store));
  const web = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => web.once('listening', resolve));
  t.after(() => web.close());
  const url = `http://127.0.0.1:${web.address().port}/uploads/${name}`;

  const full = await fetch(url);
  assert.strictEqual(full.headers.get('content-type'), 'video/mp4');
  assert.strictEqual(await full.text(), '0123456789');

  const partial = await fetch(url, { headers: { range: 'bytes=2-4' } });
  assert.strictEqual(partial.status, 206);
  assert.strictEqual(await partial.text(), '234');

  await store.remove(name);
  assert.strictEqual((await fetch(url)).status, 404);
});

test('migrasi menyalin sekali dan menghormati dry-run', async (t) => {
  const { store, objects } = await fakeS3(t);
  const name = localFile(t, 'abc');
  const options = { store, files: [name], sizeOf: () => 3, filePath: uploadPath, log: () => {} };

  assert.strictEqual((await migrate({ ...options, dryRun: true })).uploaded, 1);
  assert.strictEqual(objects.size, 0);
  assert.strictEqual((await migrate(options)).uploaded, 1);
  assert.strictEqual((await migrate(options)).skipped, 1);
  assert.ok(fs.existsSync(uploadPath(name)));
});
