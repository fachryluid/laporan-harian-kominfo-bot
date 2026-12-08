const express = require('express');
const { recordAdminAction } = require('../utils/audit');
const { cleanProfileValue } = require('../utils/profileFields');
const { QueryError } = require('../utils/query');

function readName(value) {
  const result = cleanProfileValue('unit_kerja', value);
  if (result.error) throw new QueryError(result.error);
  return result.value;
}

/** Daftar baku unit kerja. */
module.exports = (db) => {
  const router = express.Router();
  const same = (a, b) => (a || '').toLowerCase() === (b || '').toLowerCase();

  const findUnit = async (req, res) => {
    const unit = /^\d+$/.test(req.params.id) ? await db.Unit.findByPk(Number(req.params.id)) : null;
    if (!unit) res.status(404).json({ error: 'Unit kerja tidak ditemukan.' });
    return unit;
  };

  const assertNameFree = async (name, ownId) => {
    const units = await db.Unit.findAll();
    if (units.some((unit) => unit.id !== ownId && same(unit.nama, name))) {
      throw new QueryError('Nama unit kerja sudah ada.');
    }
  };

  /** Memindahkan pegawai yang unit kerjanya bertuliskan `from` ke `to`. */
  const moveProfiles = async (from, to, transaction) => {
    const [moved] = await db.UserProfile.update({ unit_kerja: to }, { where: { unit_kerja: from }, transaction });
    return moved;
  };

  router.get('/', async (req, res) => {
    const [units, profiles] = await Promise.all([
      db.Unit.findAll({ order: [['nama', 'ASC']] }),
      db.UserProfile.findAll({ attributes: ['unit_kerja'] }),
    ]);
    const counts = new Map();
    for (const { unit_kerja: name } of profiles) {
      if (!name) continue;
      const key = name.toLowerCase();
      const entry = counts.get(key) || { nama: name, jumlah_pegawai: 0 };
      entry.jumlah_pegawai += 1;
      counts.set(key, entry);
    }

    const data = units.map((unit) => ({
      id: unit.id,
      nama: unit.nama,
      jumlah_pegawai: counts.get(unit.nama.toLowerCase())?.jumlah_pegawai || 0,
    }));
    for (const unit of units) counts.delete(unit.nama.toLowerCase());

    // Tulisan bebas yang belum cocok dengan daftar, untuk dirapikan admin.
    res.json({ data, di_luar_daftar: [...counts.values()] });
  });

  router.post('/', async (req, res) => {
    const nama = readName(req.body?.nama);
    await assertNameFree(nama);
    const unit = await db.Unit.create({ nama });
    await recordAdminAction(db, req, 'unit_tambah', unit.id, { nama });
    res.status(201).json({ data: { id: unit.id, nama: unit.nama } });
  });

  router.put('/:id', async (req, res) => {
    const nama = readName(req.body?.nama);
    const unit = await findUnit(req, res);
    if (!unit) return;
    await assertNameFree(nama, unit.id);

    const before = unit.nama;
    const moved = await db.sequelize.transaction(async (transaction) => {
      await unit.update({ nama }, { transaction });
      return moveProfiles(before, nama, transaction);
    });
    await recordAdminAction(db, req, 'unit_ubah', unit.id, { sebelum: before, sesudah: nama, pegawai: moved });
    res.json({ data: { id: unit.id, nama }, pegawai_diperbarui: moved });
  });

  router.post('/:id/gabungkan', async (req, res) => {
    const from = typeof req.body?.dari === 'string' ? req.body.dari : '';
    if (!from.trim()) throw new QueryError('"dari" wajib diisi.');
    const unit = await findUnit(req, res);
    if (!unit) return;

    const moved = await moveProfiles(from, unit.nama);
    await recordAdminAction(db, req, 'unit_gabung', unit.id, { dari: from, ke: unit.nama, pegawai: moved });
    res.json({ data: { id: unit.id, nama: unit.nama }, pegawai_diperbarui: moved });
  });

  router.delete('/:id', async (req, res) => {
    const unit = await findUnit(req, res);
    if (!unit) return;
    // Profil pegawai tidak diubah; unit tersebut akan tampil di "di_luar_daftar".
    await unit.destroy();
    await recordAdminAction(db, req, 'unit_hapus', unit.id, { nama: unit.nama });
    res.json({ data: { id: unit.id, nama: unit.nama } });
  });

  return router;
};
