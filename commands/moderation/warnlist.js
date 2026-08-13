'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const config = require('../../config/moderation');
const { buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { getActiveWarns } = require('../../database/moderation/warns');
const { discordTimestamp } = require('../../utils/format');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warnlist')
    .setDescription('Список активных предупреждений пользователя')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Чьи варны показать').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');

    const warns = await getActiveWarns(interaction.guild.id, target.id);

    if (!warns.length) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У этого пользователя нет активных предупреждений.')],
        ephemeral: true,
      });
    }

    const lines = [config.divider, `-# Предупреждения — ${warns.length}`, ''];
    for (const warn of warns) {
      lines.push(`ID: ${warn.infractionId} · ${discordTimestamp(warn.createdAt, 'd')}`);
      lines.push(`  Причина: ${warn.reason}`);
    }
    lines.push(config.divider);

    const embed = new EmbedBuilder()
      .setColor(config.colors.warn)
      .setDescription(lines.join('\n'));

    return interaction.reply({ embeds: [embed] });
  },
};
