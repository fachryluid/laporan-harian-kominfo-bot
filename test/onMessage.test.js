const test = require('node:test');
const assert = require('node:assert');
const onMessage = require('../handlers/onMessage');

function setup() {
  const sent = [];
  const handle = onMessage({ sendMessage: async (_chatId, text) => { sent.push(text); } });
  const message = (extra) => ({ chat: { id: 1, type: 'private' }, from: { id: 1 }, ...extra });
  return { sent, handle, message };
}

test('album ditolak dengan satu balasan saja', async () => {
  const { sent, handle, message } = setup();
  await handle(message({ media_group_id: 'g1', photo: [{ file_id: 'a' }], caption: 'rapat' }));
  await handle(message({ media_group_id: 'g1', photo: [{ file_id: 'b' }] }));
  assert.strictEqual(sent.length, 1);
  assert.match(sent[0], /hanya boleh berisi 1 foto atau 1 video/);
});

test('lampiran tidak didukung, tanpa caption, dan terlalu besar ditolak', async () => {
  const { sent, handle, message } = setup();
  await handle(message({ document: {}, caption: 'x' }));
  await handle(message({ video: { file_id: 'v' } }));
  await handle(message({ video: { file_id: 'v', file_size: 21 * 1024 * 1024 }, caption: 'x' }));
  assert.match(sent[0], /tidak didukung/);
  assert.match(sent[1], /caption/);
  assert.match(sent[2], /20 MB/);
});

test('pesan grup biasa diabaikan, command di grup diarahkan ke chat pribadi', async () => {
  const { sent, handle } = setup();
  const group = (text) => ({ chat: { id: 2, type: 'group' }, from: { id: 1 }, text });
  await handle(group('rapat'));
  await handle(group('/profil'));
  assert.strictEqual(sent.length, 1);
  assert.match(sent[0], /chat pribadi/);
});
