const test = require('node:test');
const assert = require('node:assert');
const moment = require('moment');
const { cleanDeskripsiAI, generateCaption, getReplyMarkup } = require('../utils/helpers');
const { getCommandSuggestion } = require('../utils/commandSuggestions');
const { commandRegex } = require('../utils/commandRegex');
const { getSesiJamKerja } = require('../utils/jamKerja');
const { extractMedia } = require('../utils/media');
const { perbaikiDeskripsi, getGeminiModels, buildPrompt } = require('../utils/perbaikiDeskripsi');

test('cleanDeskripsiAI tidak merusak jam, domain, dan angka', () => {
  for (const text of [
    'Mengikuti rapat pukul 09:00 di aula',
    'Memperbarui website buolkab.go.id',
    'Mendata 1.500 berkas',
    'Melaksanakan kegiatan: instalasi jaringan',
  ]) {
    assert.strictEqual(cleanDeskripsiAI(text), text);
  }
});

test('cleanDeskripsiAI membuang label, tanda kutip, dan karakter tak terlihat', () => {
  assert.strictEqual(cleanDeskripsiAI('Hasil: "memasang router ,lalu menguji."'), 'Memasang router, lalu menguji.');
  assert.strictEqual(cleanDeskripsiAI('"memasang​ router."'), 'Memasang router.');
});

test('kalimat laporan tidak dianggap command', () => {
  for (const text of ['Monitoring jaringan OPD', 'Mulai menyusun dokumen', 'Hapus data duplikat', 'constructor']) {
    assert.strictEqual(getCommandSuggestion(text), null);
  }
  assert.strictEqual(getCommandSuggestion('unduh'), '/unduh');
  assert.strictEqual(getCommandSuggestion('unduh Juni 2025'), '/unduh');
  assert.strictEqual(getCommandSuggestion('hapus'), '/hapuslaporanterakhir');
});

test('command hanya cocok di awal pesan', () => {
  assert.ok(!commandRegex('unduh').test('Menjelaskan cara pakai /unduh'));
  assert.ok(!commandRegex('unduh').test('/unduhan'));
  assert.strictEqual('/unduh@NamaBot Juni 2025'.match(commandRegex('unduh'))[1], 'Juni 2025');
});

test('sesi jam kerja', () => {
  assert.strictEqual(getSesiJamKerja(moment('2026-12-07T09:00:00')), '07:30 s.d 12:00'); // Senin
  assert.strictEqual(getSesiJamKerja(moment('2026-12-11T16:15:00')), '13:00 s.d 16:30'); // Jumat
  assert.strictEqual(getSesiJamKerja(moment('2026-12-12T09:00:00')), '09:00'); // Sabtu
});

test('jenis media', () => {
  assert.strictEqual(extractMedia({ photo: [{ file_id: 'a' }, { file_id: 'b' }] }).fileId, 'b');
  assert.strictEqual(extractMedia({ video: { file_id: 'v' } }).type, 'video');
  assert.strictEqual(extractMedia({ document: {} }).type, 'unsupported');
  assert.strictEqual(extractMedia({ text: 'halo' }), null);
});

test('urutan model Gemini', () => {
  delete process.env.GEMINI_MODELS;
  assert.deepStrictEqual(getGeminiModels(), ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite']);
});

test('AI pindah ke provider berikutnya saat gagal', async () => {
  const calls = [];
  const provider = (name, impl) => ({ name, call: async () => { calls.push(name); return impl(); } });
  const result = await perbaikiDeskripsi('teks', '', '', { providers: [
    provider('a', () => { throw new Error('404'); }),
    provider('b', () => null),
    provider('c', () => 'hasil'),
  ] });
  assert.deepStrictEqual(calls, ['a', 'b', 'c']);
  assert.strictEqual(result.text, 'hasil');
  assert.strictEqual(result.usedAI, true);
});

test('zona waktu karangan AI dibuang', async () => {
  const providers = [{ name: 'a', call: async () => 'Rapat pukul 09.00 WIB.' }];
  assert.strictEqual((await perbaikiDeskripsi('rapat jam 9', '', '', { providers })).text, 'Rapat pukul 09.00.');
  assert.strictEqual((await perbaikiDeskripsi('rapat 09.00 WIB', '', '', { providers })).text, 'Rapat pukul 09.00 WIB.');
});

test('penanda TIDAK_JELAS dari AI dikenali', async () => {
  const run = (answer) => perbaikiDeskripsi('tes', '', '', { providers: [{ name: 'a', call: async () => answer }] });
  assert.strictEqual((await run('TIDAK_JELAS\n')).unclear, true);
  assert.strictEqual((await run('**TIDAK_JELAS**')).unclear, true);
  assert.strictEqual((await run('Tidak jelasnya data diverifikasi ulang.')).unclear, undefined);
});

test('tanpa AI, teks asli dipakai', async () => {
  const result = await perbaikiDeskripsi('teks asli: 09:00', '', '', { providers: [
    { name: 'a', call: async () => { throw new Error('mati'); } },
  ] });
  assert.deepStrictEqual(result, { text: 'teks asli: 09:00', duration: 0, usedAI: false });
});

test('pratinjau di-escape dan tombol membawa ID draf', () => {
  assert.match(generateCaption({ deskripsi: 'a_b <c>' }), /a_b &lt;c&gt;/);
  const buttons = getReplyMarkup('abc123', { usedAI: false }).inline_keyboard[0];
  assert.deepStrictEqual(buttons.map((b) => b.callback_data), [
    'laporan:simpan_asli:abc123', 'laporan:ulang:abc123', 'laporan:batal:abc123',
  ]);
});

test('memori masuk ke prompt hanya jika ada', () => {
  assert.doesNotMatch(buildPrompt('rapat', 'U', 'J'), /Preferensi gaya|Konteks kerja -/);
  const prompt = buildPrompt('rapat', 'U', 'J', { gaya: ['singkat'], konteks: ['SIMPEG aplikasi'] });
  assert.match(prompt, /Preferensi gaya.*\s+- singkat/);
  assert.match(prompt, /Konteks kerja -.*\s+- SIMPEG aplikasi/);
});
