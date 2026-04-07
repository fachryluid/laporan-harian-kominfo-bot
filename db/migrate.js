const fs = require('fs');
const path = require('path');
const db = require('../models');

const MIGRATION_TABLE = 'schema_migrations';

async function ensureMigrationTable() {
  await db.sequelize.query(`
    CREATE TABLE IF NOT EXISTS ${MIGRATION_TABLE} (
      id VARCHAR(255) NOT NULL PRIMARY KEY,
      run_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function getExecutedMigrationIds() {
  const [rows] = await db.sequelize.query(`SELECT id FROM ${MIGRATION_TABLE}`);
  return new Set(rows.map((row) => row.id));
}

function getMigrationFiles() {
  const migrationsDir = path.join(__dirname, 'migrations');
  if (!fs.existsSync(migrationsDir)) return [];

  return fs.readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.js'))
    .sort()
    .map((file) => ({
      file,
      fullPath: path.join(migrationsDir, file),
    }));
}

async function runMigrations() {
  await ensureMigrationTable();
  const executed = await getExecutedMigrationIds();
  const migrationFiles = getMigrationFiles();
  const queryInterface = db.sequelize.getQueryInterface();

  for (const migrationFile of migrationFiles) {
    // eslint-disable-next-line global-require, import/no-dynamic-require
    const migration = require(migrationFile.fullPath);
    const migrationId = migration.id || migrationFile.file;

    if (executed.has(migrationId)) continue;

    if (typeof migration.up !== 'function') {
      throw new Error(`Migration ${migrationFile.file} tidak memiliki fungsi "up".`);
    }

    await migration.up({
      queryInterface,
      Sequelize: db.Sequelize,
      sequelize: db.sequelize,
    });

    await db.sequelize.query(`INSERT INTO ${MIGRATION_TABLE} (id) VALUES (?)`, {
      replacements: [migrationId],
    });

    console.log(`[migration] applied: ${migrationId}`);
  }
}

module.exports = { runMigrations };

if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('[migration] completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('[migration] failed:', error);
      process.exit(1);
    });
}

