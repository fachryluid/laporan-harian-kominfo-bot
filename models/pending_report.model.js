module.exports = (sequelize, Sequelize) => {
  const PendingReport = sequelize.define('pending_reports', {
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
    draft_id: {
      type: Sequelize.STRING(16),
      allowNull: true,
    },
    message_date: {
      type: Sequelize.DATE,
      allowNull: true,
    },
    username: {
      type: Sequelize.STRING(150),
      allowNull: false,
    },
    raw: {
      type: Sequelize.TEXT,
      allowNull: false,
    },
    deskripsi_ai: {
      type: Sequelize.TEXT,
      allowNull: true,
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
  }, {
    freezeTableName: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  });

  return PendingReport;
};

