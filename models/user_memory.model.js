module.exports = (sequelize, Sequelize) => sequelize.define('user_memories', {
  user_id: {
    type: Sequelize.BIGINT,
    allowNull: false,
  },
  jenis: {
    type: Sequelize.STRING(10), // 'gaya' | 'konteks'
    allowNull: false,
  },
  isi: {
    type: Sequelize.STRING(300),
    allowNull: false,
  },
}, {
  indexes: [{ fields: ['user_id'] }],
});
