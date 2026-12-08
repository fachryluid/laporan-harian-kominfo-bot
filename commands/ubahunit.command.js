const { registerProfileCommand } = require('../utils/profileCommand');
const { listUnitNames, renderUnitChoices, resolveUnit } = require('../utils/units');

module.exports = (bot) => registerProfileCommand(bot, {
  command: 'ubahunit',
  field: 'unit_kerja',
  hint: '<unit kerja>',
  example: 'Bidang Aplikasi dan Informatika',
  help: async () => renderUnitChoices(await listUnitNames()),
  resolve: resolveUnit,
});
