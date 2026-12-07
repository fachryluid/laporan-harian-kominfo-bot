module.exports = {
  id: '004-create-user-memories',
  up: async ({ queryInterface, Sequelize }) => {
    const tables = (await queryInterface.showAllTables()).map((t) => String(t).toLowerCase());
    if (tables.includes('user_memories')) return;

    await queryInterface.createTable('user_memories', {
      id: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
      user_id: { type: Sequelize.BIGINT, allowNull: false },
      jenis: { type: Sequelize.STRING(10), allowNull: false },
      isi: { type: Sequelize.STRING(300), allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('user_memories', ['user_id']);
  },
};
