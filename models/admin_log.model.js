module.exports = (sequelize, Sequelize) => sequelize.define('admin_logs', {
  actor: { type: Sequelize.STRING(100), allowNull: false },
  action: { type: Sequelize.STRING(50), allowNull: false },
  target: { type: Sequelize.STRING(100), allowNull: true },
  detail: { type: Sequelize.TEXT, allowNull: true },
});
