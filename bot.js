require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');
const db = require('./models');
const { runMigrations } = require('./db/migrate');
const { registerCommands, getCommandNames } = require('./utils/commandLoader');
const { logEvent } = require('./utils/logger');
const { guardCommands } = require('./utils/guardCommands');
const { UPLOADS_DIR, getS3Store } = require('./utils/uploads');

const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN, {
  polling: {
    interval: 1000,
    autoStart: false, // mulai setelah database & handler siap agar pesan tidak hilang
    params: { timeout: 10 },
  },
});

const onMessage = require('./handlers/onMessage');
const onCallback = require('./handlers/onCallback');

async function waitForDb(maxRetries = 10, delay = 2000) {
  for (let i = 1; i <= maxRetries; i += 1) {
    try {
      await db.sequelize.authenticate();
      console.log('✅ Koneksi ke database berhasil.');
      return;
    } catch (err) {
      console.warn(`⏳ DB belum siap (percobaan ${i}/${maxRetries})`);
      if (i === maxRetries) throw err;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

async function setupSchema() {
  await runMigrations();

  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    await db.sequelize.sync();
    console.log('✅ Sequelize sync dijalankan (mode non-production).');
  } else {
    console.log('ℹ️ Sequelize sync dilewati (mode production, memakai migration).');
  }
}

function normalizeCommand(rawCommand) {
  return rawCommand.split('@')[0].toLowerCase();
}

(async () => {
  try {
    await waitForDb();
    await setupSchema();

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    getS3Store(); // konfigurasi penyimpanan yang salah ketahuan saat startup

    guardCommands(bot);
    registerCommands(bot);

    bot.on('message', onMessage(bot));
    bot.on('callback_query', onCallback(bot));

    bot.onText(/^\/([^\s]+)/, (msg, match) => {
      const knownCommands = getCommandNames();
      const inputCommand = normalizeCommand(match[1]);
      if (!knownCommands.includes(inputCommand)) {
        bot.sendMessage(msg.chat.id, `❌ Perintah /${inputCommand} tidak dikenali.`);
      }
    });

    await bot.startPolling();
    console.log('🤖 Bot Telegram siap menerima pesan...');
  } catch (err) {
    console.error('❌ Gagal inisialisasi bot:', err);
    process.exit(1);
  }
})();

bot.on('polling_error', (err) => {
  logEvent({
    event: 'polling_error',
    action: 'telegram_polling',
    status: 'error',
    error: `${err.code || ''} ${err.message}`.trim(),
  });

  if (['ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN'].includes(err.code)) {
    console.log('🔁 Mencoba reconnect ke Telegram dalam 5 detik...');
    setTimeout(() => bot.startPolling(), 5000);
  }
});

process.on('uncaughtException', (err) => {
  logEvent({
    event: 'uncaught_exception',
    action: 'process',
    status: 'error',
    error: err.message,
  });
});

process.on('unhandledRejection', (reason) => {
  logEvent({
    event: 'unhandled_rejection',
    action: 'process',
    status: 'error',
    error: reason?.message || String(reason),
  });
});

