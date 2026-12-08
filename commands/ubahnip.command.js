const { registerProfileCommand } = require('../utils/profileCommand');

module.exports = (bot) => registerProfileCommand(bot, {
  command: 'ubahnip',
  field: 'nip',
  hint: '<nomor NIP>',
  example: '198909092020121001',
});
