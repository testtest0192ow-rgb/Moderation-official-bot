'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { createInfraction } = require('../../database/moderation/infractions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('note')
    .setDescription('Добавить внутреннюю заметку на пользователя (без наказания)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('О ком заметка').setRequired(true))
    .addStringOption((opt) =>
      opt.setName('текст').setDescription('Текст заметки').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');
    const text = interaction.options.getString('текст');

    if (text.length > 1000) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Заметка слишком длинная (максимум 1000 символов).')],
        ephemeral: true,
      });
    }

    const infraction = await createInfraction({
      guildId: interaction.guild.id,
      userId: target.id,
      moderatorId: interaction.user.id,
      reason: text,
      type: 'note',
      active: false, // заметка — не активное наказание, просто запись
    });

    const embed = buildModerationEmbed({
      action: 'note',
      user: target,
      moderator: interaction.user,
      reason: text,
      infractionId: infraction.infractionId,
    });

    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
