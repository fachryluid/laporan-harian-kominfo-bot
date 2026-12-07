// Tabel inti agar database kosong di production lengkap tanpa sequelize.sync().
module.exports = {
  id: '002-create-core-tables',
  up: async ({ queryInterface, Sequelize }) => {
    const tables = (await queryInterface.showAllTables()).map((t) => String(t).toLowerCase());
    const timestamps = {
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    };

    if (!tables.includes('user_profiles')) {
      await queryInterface.createTable('user_profiles', {
        user_id: { type: Sequelize.BIGINT, allowNull: false, primaryKey: true },
        nama: { type: Sequelize.STRING(150), allowNull: true },
        nip: { type: Sequelize.STRING(50), allowNull: true },
        jabatan: { type: Sequelize.STRING(150), allowNull: true },
        unit_kerja: { type: Sequelize.STRING(200), allowNull: true },
        ...timestamps,
      });
    }

    if (!tables.includes('reports')) {
      await queryInterface.createTable('reports', {
        id: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        user_id: { type: Sequelize.BIGINT, allowNull: false },
        username: { type: Sequelize.STRING(150), allowNull: false },
        deskripsi: { type: Sequelize.TEXT, allowNull: false },
        deskripsi_ai: { type: Sequelize.TEXT, allowNull: true },
        foto: { type: Sequelize.STRING, allowNull: true },
        ...timestamps,
      });
    }
  },
};
