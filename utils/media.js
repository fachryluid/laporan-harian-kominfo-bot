// Batas unduhan file melalui Telegram Bot API.
const MAX_FILE_BYTES = 20 * 1024 * 1024;

const UNSUPPORTED_KEYS = ['animation', 'document', 'video_note', 'audio', 'voice', 'sticker'];

/**
 * @returns {null | {type: 'photo'|'video'|'unsupported', fileId?: string, size?: number}}
 */
function extractMedia(msg) {
  if (msg.photo?.length) {
    const photo = msg.photo.at(-1); // resolusi terbesar
    return { type: 'photo', fileId: photo.file_id, size: photo.file_size };
  }
  if (msg.video) {
    return { type: 'video', fileId: msg.video.file_id, size: msg.video.file_size };
  }
  if (UNSUPPORTED_KEYS.some((key) => msg[key])) return { type: 'unsupported' };
  return null;
}

const mediaTypeFromName = (fileName) => {
  if (!fileName) return null;
  return /\.(mp4|mov|m4v|webm|3gp|mkv|avi)$/i.test(fileName) ? 'video' : 'photo';
};

module.exports = { extractMedia, mediaTypeFromName, MAX_FILE_BYTES };
