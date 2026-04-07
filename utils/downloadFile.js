const fs = require('fs');
const https = require('https');

function safeUnlink(filePath) {
  if (!filePath) return;
  fs.unlink(filePath, () => { });
}

exports.downloadFile = function (filePath, destPath, options = {}) {
  const timeoutMs = options.timeoutMs || 20000;
  const url = `https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${filePath}`;

  return new Promise((resolve, reject) => {
    let settled = false;
    const fileStream = fs.createWriteStream(destPath);

    const fail = (error) => {
      if (settled) return;
      settled = true;
      fileStream.destroy();
      safeUnlink(destPath);
      reject(error);
    };

    const request = https.get(url, (response) => {
      if (response.statusCode !== 200) {
        response.resume();
        fail(new Error(`Gagal mengunduh file Telegram. Status code: ${response.statusCode}`));
        return;
      }

      response.pipe(fileStream);
    });

    request.setTimeout(timeoutMs, () => {
      request.destroy(new Error(`Unduhan file timeout (${timeoutMs}ms)`));
    });

    request.on('error', fail);
    fileStream.on('error', fail);

    fileStream.on('finish', () => {
      if (settled) return;
      settled = true;
      fileStream.close(() => resolve());
    });
  });
};

