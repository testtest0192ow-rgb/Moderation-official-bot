'use strict';

const { buildErrorEmbed } = require('../../../systems/moderation/embed-builder');
const { getPending, deletePending } = require('../../../systems/moderation/pending-actions');

/**
 * customId: mod_cancel_<token>
 */
module.exports = {
  customId: 'mod_cancel_',

  async execute(interaction) {
    const token = interaction.customId.replace('mod_cancel_', '');
    deletePending(token);

    return interaction.update({
      embeds: [buildErrorEmbed('Действие отменено.')],
      components: [],
    });
  },
};
