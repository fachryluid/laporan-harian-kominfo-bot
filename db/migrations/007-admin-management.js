// Status pegawai, daftar baku unit kerja, dan catatan aktivitas admin.
module.exports = {
  id: '007-admin-management',
  up: async ({ queryInterface, Sequelize, sequelize }) => {
    const profiles = await queryInterface.describeTable('user_profiles');
    if (!profiles.status) {
      await queryInterface.addColumn('user_profiles', 'status', { type: Sequelize.STRING(10), allowNull: true });
      // Pengguna yang sudah ada dianggap pegawai yang sah.
      await sequelize.query("UPDATE user_profiles SET status = 'aktif'");
    }

    const tables = (await queryInterface.showAllTables()).map((t) => String(t).toLowerCase());
    const timestamps = {
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    };
    const id = { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true };

    if (!tables.includes('units')) {
      await queryInterface.createTable('units', {
        id,
        nama: { type: Sequelize.STRING(200), allowNull: false, unique: true },
        ...timestamps,
      });
    }

    if (!tables.includes('admin_logs')) {
      await queryInterface.createTable('admin_logs', {
        id,
        actor: { type: Sequelize.STRING(100), allowNull: false },
        action: { type: Sequelize.STRING(50), allowNull: false },
        target: { type: Sequelize.STRING(100), allowNull: true },
        detail: { type: Sequelize.TEXT, allowNull: true },
        ...timestamps,
      });
    }
  },
};
