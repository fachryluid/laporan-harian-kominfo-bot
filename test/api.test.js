const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const { Op } = require('sequelize');
const apiRoutes = require('../routes');
const { isAllowedIp, parseIpAllowlist } = require('../utils/apiAuth');

const TOKEN = 'a'.repeat(40);

function fakeDb() {
  const keys = [];
  const wrap = (data) => ({ ...data, async update(changes) { Object.assign(this, changes); } });
  return {
    keys,
    Sequelize: { Op },
    AdminLog: { create: async () => {} },
    ApiKey: {
      async create(data) {
        const record = wrap({ id: keys.length + 1, createdAt: new Date(), revoked_at: null, ...data });
        keys.push(record);
        return record;
      },
      findAll: async () => keys,
      findByPk: async (id) => keys.find((key) => key.id === id) || null,
      findOne: async ({ where }) => keys.find((key) => key.key_hash === where.key_hash) || null,
    },
    Laporan: {
      findAndCountAll: async () => ({
        count: 1,
        rows: [{ id: 7, user_id: 5, deskripsi: 'asli', deskripsi_ai: null, foto: '5_a.jpg' }],
      }),
    },
    UserProfile: { findAll: async () => [{ user_id: 5, nama: 'Budi', nip: '1' }] },
  };
}

async function start(t, options = {}) {
  const db = fakeDb();
  const app = express();
  app.use('/api', apiRoutes(db, { adminToken: TOKEN, storageUrl: 'https://x/uploads', ...options }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());

  const call = async (path, { token, method = 'GET', body, headers = {} } = {}) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method,
      headers: {
        ...(token && { authorization: `Bearer ${token}` }),
        ...(body && { 'content-type': 'application/json' }),
        ...headers,
      },
      body,
    });
    return { status: response.status, body: await response.json() };
  };
  return { db, call };
}

test('API admin menolak tanpa token, meski mengaku dari website diskominfo', async (t) => {
  const { call } = await start(t);
  const headers = { origin: 'https://diskominfo.buolkab.go.id' };
  assert.strictEqual((await call('/admin/keys', { headers })).status, 401);
  assert.strictEqual((await call('/admin/keys', { token: 'b'.repeat(40) })).status, 401);
});

test('API admin mati bila token kosong atau terlalu pendek', async (t) => {
  const { call } = await start(t, { adminToken: 'pendek' });
  assert.strictEqual((await call('/admin/keys', { token: 'pendek' })).status, 503);
});

test('API admin membatasi IP', async (t) => {
  const { call } = await start(t, { adminAllowedIps: '10.0.0.1' });
  assert.strictEqual((await call('/admin/keys', { token: TOKEN })).status, 401);
  const list = parseIpAllowlist('10.0.0.0/24');
  assert.ok(isAllowedIp(list, '::ffff:10.0.0.9'));
  assert.ok(!isAllowedIp(list, '10.0.1.9'));
  assert.throws(() => parseIpAllowlist('diskominfo.buolkab.go.id'));
});

test('siklus key: dibuat, dipakai membaca laporan, dicabut', async (t) => {
  const { db, call } = await start(t);
  const created = await call('/admin/keys', { token: TOKEN, method: 'POST', body: '{"name":"SIMPEG"}' });
  assert.strictEqual(created.status, 201);
  const { key, id } = created.body.data;
  assert.notStrictEqual(db.keys[0].key_hash, key);

  const listed = await call('/admin/keys', { token: TOKEN });
  assert.ok(!JSON.stringify(listed.body).includes(key));
  assert.ok(!JSON.stringify(listed.body).includes(db.keys[0].key_hash));

  const data = await call('/v1/laporan', { token: key });
  assert.strictEqual(data.status, 200);
  assert.strictEqual(data.body.data[0].deskripsi, 'asli');
  assert.strictEqual(data.body.data[0].pegawai.nama, 'Budi');
  assert.strictEqual(data.body.data[0].lampiran.url, 'https://x/uploads/5_a.jpg');

  // API key tidak berlaku untuk API admin, token admin tidak berlaku untuk API data.
  assert.strictEqual((await call('/admin/keys', { token: key })).status, 401);
  assert.strictEqual((await call('/v1/laporan', { token: TOKEN })).status, 401);

  await call(`/admin/keys/${id}`, { token: TOKEN, method: 'DELETE' });
  assert.strictEqual((await call('/v1/laporan', { token: key })).status, 401);
});

test('key kedaluwarsa dan input salah ditolak', async (t) => {
  const { db, call } = await start(t);
  const post = (body) => call('/admin/keys', { token: TOKEN, method: 'POST', body });
  assert.strictEqual((await post('{}')).status, 400);
  assert.strictEqual((await post('{"name":"x","expires_at":"2000-01-01"}')).status, 400);
  assert.strictEqual((await post('{rusak')).status, 400);

  const { key } = (await post('{"name":"x"}')).body.data;
  for (const query of ['dari=kemarin', 'limit=501', 'page=0', 'nip=1&nip=2']) {
    assert.strictEqual((await call(`/v1/laporan?${query}`, { token: key })).status, 400, query);
  }
  db.keys[0].expires_at = new Date(Date.now() - 1000);
  assert.strictEqual((await call('/v1/laporan', { token: key })).status, 401);
});
