module.exports = {
  id: '003-report-flow-columns',
  up: async ({ queryInterface, Sequelize }) => {
    const pending = await queryInterface.describeTable('pending_reports');

    if (!pending.draft_id) {
      await queryInterface.addColumn('pending_reports', 'draft_id', { type: Sequelize.STRING(16), allowNull: true });
    }
    if (!pending.message_date) {
      await queryInterface.addColumn('pending_reports', 'message_date', { type: Sequelize.DATE, allowNull: true });
    }

    // deskripsi_ai kosong = AI tidak tersedia, teks asli yang dipakai.
    await queryInterface.changeColumn('pending_reports', 'deskripsi_ai', { type: Sequelize.TEXT, allowNull: true });
    await queryInterface.changeColumn('pending_reports', 'username', { type: Sequelize.STRING(150), allowNull: false });
    await queryInterface.changeColumn('reports', 'username', { type: Sequelize.STRING(150), allowNull: false });
    await queryInterface.changeColumn('user_profiles', 'nama', { type: Sequelize.STRING(150), allowNull: true });
    await queryInterface.changeColumn('user_profiles', 'jabatan', { type: Sequelize.STRING(150), allowNull: true });
    await queryInterface.changeColumn('user_profiles', 'unit_kerja', { type: Sequelize.STRING(200), allowNull: true });
  },
};
