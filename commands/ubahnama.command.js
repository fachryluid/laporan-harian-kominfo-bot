const { registerProfileCommand } = require('../utils/profileCommand');

module.exports = (bot) => registerProfileCommand(bot, {
  command: 'ubahnama',
  field: 'nama',
  label: 'Nama',
  maxLength: 150,
  hint: '<nama lengkap>',
  example: 'John Doe',
});
