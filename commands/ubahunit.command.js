const { registerProfileCommand } = require('../utils/profileCommand');

module.exports = (bot) => registerProfileCommand(bot, {
  command: 'ubahunit',
  field: 'unit_kerja',
  label: 'Unit kerja',
  maxLength: 200,
  hint: '<unit kerja>',
  example: 'Bidang Aplikasi dan Informatika',
});
