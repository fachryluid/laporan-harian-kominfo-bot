module.exports = {
  id: '005-add-ai-enabled',
  up: async ({ queryInterface, Sequelize }) => {
    const profiles = await queryInterface.describeTable('user_profiles');
    if (profiles.ai_enabled) return;

    await queryInterface.addColumn('user_profiles', 'ai_enabled', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    });
  },
};
