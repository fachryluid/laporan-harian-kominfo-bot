module.exports = {
  id: '001-create-pending-reports',
  up: async ({ queryInterface, Sequelize }) => {
    try {
      await queryInterface.describeTable('pending_reports');
      return;
    } catch (_) {
      // Table belum ada, lanjut create.
    }

    await queryInterface.createTable('pending_reports', {
      user_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        primaryKey: true,
      },
      chat_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
      },
      message_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
      },
      username: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },
      raw: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      deskripsi_ai: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      file_name: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      retry_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      duration_ms: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });
  },
};
