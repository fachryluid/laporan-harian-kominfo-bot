/** Regex command yang hanya cocok jika pesan DIAWALI command tersebut. Argumen ada di match[1]. */
const commandRegex = (name) => new RegExp(`^\\/${name}(?:@\\w+)?(?:\\s+([\\s\\S]+?))?\\s*$`, 'i');

module.exports = { commandRegex };
