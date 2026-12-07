const { registerProfileCommand } = require('../utils/profileCommand');

module.exports = (bot) => registerProfileCommand(bot, {
  command: 'ubahnip',
  field: 'nip',
  label: 'NIP',
  maxLength: 18,
  hint: '<nomor NIP>',
  example: '198909092020121001',
  normalize: (value) => value.replace(/[\s.-]/g, ''),
  validate: (value) => (/^\d{18}$/.test(value) ? null : 'NIP harus terdiri dari 18 digit angka.'),
});
