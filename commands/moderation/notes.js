'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const config = require('../../config/moderation');
const { buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { getNotes } = require('../../database/moderation/infractions');
const { discordTimestamp } = require('../../utils/format');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('notes')
    .setDescription('Показать заметки на пользователя')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Чьи заметки показать').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');

    const notes = await getNotes(interaction.guild.id, target.id);
    if (!notes.length) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Заметок по этому пользователю нет.')],
        ephemeral: true,
      });
    }

    const lines = [config.divider, `-# Заметки — ${notes.length}`, ''];
    for (const note of notes) {
      lines.push(`${discordTimestamp(note.createdAt, 'd')} · <@${note.moderatorId}>`);
      lines.push(`  ${note.reason}`);
    }
    lines.push(config.divider);

    const embed = new EmbedBuilder()
      .setColor(config.colors.note)
      .setDescription(lines.join('\n'));

    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
