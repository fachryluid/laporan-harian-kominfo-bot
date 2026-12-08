module.exports = (sequelize, Sequelize) => sequelize.define('units', {
  nama: { type: Sequelize.STRING(200), allowNull: false, unique: true },
});
