'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { getActiveMute, removeMute } = require('../../database/moderation/mutes');
const { clearScheduled } = require('../../systems/moderation/scheduler');
const { removeMuteRole } = require('../../systems/moderation/role-manager');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('Снять мут с пользователя')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('С кого снять мут').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');

    const active = await getActiveMute(interaction.guild.id, target.id);
    if (!active) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У этого пользователя нет активного мута.')],
        ephemeral: true,
      });
    }

    const targetMember = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (targetMember) {
      await targetMember.timeout(null, `Размут — ${interaction.user.tag}`).catch(() => null);
      await removeMuteRole(targetMember);
    }

    await removeMute(active.infractionId, interaction.user.id);
    clearScheduled(active.infractionId);

    const embed = buildModerationEmbed({
      action: 'unmute',
      user: target,
      moderator: interaction.user,
      infractionId: active.infractionId,
    });

    return interaction.reply({ embeds: [embed] });
  },
};
