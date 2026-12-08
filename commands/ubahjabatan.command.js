const { registerProfileCommand } = require('../utils/profileCommand');

module.exports = (bot) => registerProfileCommand(bot, {
  command: 'ubahjabatan',
  field: 'jabatan',
  hint: '<nama jabatan>',
  example: 'Pranata Komputer Ahli Pertama',
});
