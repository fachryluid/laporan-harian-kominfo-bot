const { registerProfileCommand } = require('../utils/profileCommand');

module.exports = (bot) => registerProfileCommand(bot, {
  command: 'ubahnama',
  field: 'nama',
  hint: '<nama lengkap>',
  example: 'John Doe',
});
