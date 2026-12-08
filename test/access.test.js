const test = require('node:test');
const assert = require('node:assert');
const { accessDenial, effectiveStatus } = require('../utils/access');
const { cleanProfileValue } = require('../utils/profileFields');

test('status pegawai mengikuti keputusan admin, lalu pengaturan persetujuan', (t) => {
  const previous = process.env.REQUIRE_APPROVAL;
  t.after(() => {
    if (previous === undefined) delete process.env.REQUIRE_APPROVAL;
    else process.env.REQUIRE_APPROVAL = previous;
  });

  process.env.REQUIRE_APPROVAL = 'false';
  assert.strictEqual(accessDenial({ status: null }), null);
  assert.match(accessDenial({ status: 'nonaktif' }), /dinonaktifkan/);

  process.env.REQUIRE_APPROVAL = 'true';
  assert.strictEqual(effectiveStatus({ status: null }), 'menunggu');
  assert.strictEqual(accessDenial({ status: 'aktif' }), null);
});

test('aturan isian profil', () => {
  assert.deepStrictEqual(cleanProfileValue('nip', '19890909 202012 1 001'), { value: '198909092020121001' });
  assert.ok(cleanProfileValue('nip', '123').error);
  assert.ok(cleanProfileValue('nama', '  <> ').error);
  assert.ok(cleanProfileValue('jabatan', 5).error);
});
