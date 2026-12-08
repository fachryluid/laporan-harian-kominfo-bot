module.exports = (sequelize, Sequelize) => sequelize.define('api_keys', {
  name: { type: Sequelize.STRING(100), allowNull: false },
  prefix: { type: Sequelize.STRING(16), allowNull: false },
  // Hanya hash yang disimpan; key asli tidak bisa dibaca ulang.
  key_hash: { type: Sequelize.CHAR(64), allowNull: false, unique: true },
  expires_at: { type: Sequelize.DATE, allowNull: true },
  revoked_at: { type: Sequelize.DATE, allowNull: true },
  last_used_at: { type: Sequelize.DATE, allowNull: true },
});
