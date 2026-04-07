const db = require('./../models');
const { runMigrations } = require('./migrate');

async function main() {
  await runMigrations();
  await db.sequelize.sync();
  console.log('Sync selesai (mode development).');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Sync gagal:', error);
    process.exit(1);
  });

