'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { logAction } = require('../../systems/moderation/logger');
const { getActiveShadowMute, removeShadowMute } = require('../../database/moderation/shadow-mutes');
const { clearScheduled } = require('../../systems/moderation/scheduler');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sunmute')
    .setDescription('Снять скрытый мут')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('С кого снять скрытый мут').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');

    const active = await getActiveShadowMute(interaction.guild.id, target.id);
    if (!active) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У этого пользователя нет активного скрытого мута.')],
        ephemeral: true,
      });
    }

    await removeShadowMute(active.infractionId, interaction.user.id);
    clearScheduled(active.infractionId);

    const embed = buildModerationEmbed({
      action: 'sunmute',
      user: target,
      moderator: interaction.user,
      infractionId: active.infractionId,
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
