'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { logAction } = require('../../systems/moderation/logger');
const { getById, updateReason } = require('../../database/moderation/infractions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('infraction-edit')
    .setDescription('Изменить причину уже выданного наказания')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addStringOption((opt) =>
      opt.setName('id').setDescription('ID инфракшена').setRequired(true))
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Новая причина').setMaxLength(500).setRequired(true)),

  async execute(interaction) {
    const infractionId = interaction.options.getString('id');
    const newReason = interaction.options.getString('причина');

    const infraction = await getById(infractionId);
    if (!infraction || infraction.guildId !== interaction.guild.id) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Инфракшен с таким ID не найден.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const oldReason = infraction.reason;
    await updateReason(infractionId, newReason);

    const embed = buildModerationEmbed({
      action: 'infractionEdit',
      user: { id: infraction.userId },
      moderator: interaction.user,
      infractionId,
      extra: [
        { label: 'Было', value: oldReason },
        { label: 'Стало', value: newReason },
      ],
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};
