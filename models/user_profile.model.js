module.exports = (sequelize, Sequelize) => {
  const UserProfile = sequelize.define("user_profiles", {
    user_id: {
      type: Sequelize.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    nama: {
      type: Sequelize.STRING(150),
      allowNull: true,
    },
    nip: {
      type: Sequelize.STRING(50),
      allowNull: true,
    },
    jabatan: {
      type: Sequelize.STRING(150),
      allowNull: true,
    },
    ai_enabled: {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    status: {
      type: Sequelize.STRING(10),
      allowNull: true,
    },
    unit_kerja: {
      type: Sequelize.STRING(200),
      allowNull: true,
    },
  });

  return UserProfile;
};
