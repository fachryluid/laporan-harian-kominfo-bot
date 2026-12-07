const { registerProfileCommand } = require('../utils/profileCommand');

module.exports = (bot) => registerProfileCommand(bot, {
  command: 'ubahjabatan',
  field: 'jabatan',
  label: 'Jabatan',
  maxLength: 150,
  hint: '<nama jabatan>',
  example: 'Pranata Komputer Ahli Pertama',
});
