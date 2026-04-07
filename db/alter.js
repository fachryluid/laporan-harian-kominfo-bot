const db = require('../models');
const { runMigrations } = require('./migrate');

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Script alter dinonaktifkan di production. Gunakan migration versioned.');
  }

  await runMigrations();
  await db.sequelize.sync({ alter: true });
  console.log('Alter selesai (mode non-production).');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Alter gagal:', error);
    process.exit(1);
  });

