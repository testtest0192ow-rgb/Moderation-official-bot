'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions } = require('../../systems/moderation/permissions');
const { logAction } = require('../../systems/moderation/logger');
const { createInfraction } = require('../../database/moderation/infractions');

const MAX_TARGETS = 25;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('massban')
    .setDescription('Забанить несколько пользователей по ID сразу')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((opt) =>
      opt
        .setName('id-список')
        .setDescription('ID через пробел или запятую (максимум 25)')
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Причина').setRequired(false)),

  async execute(interaction) {
    const raw = interaction.options.getString('id-список');
    const reason = interaction.options.getString('причина') ?? 'Массовый бан';

    const ids = [...new Set(raw.split(/[\s,]+/).filter((id) => /^\d{17,20}$/.test(id)))];

    if (!ids.length) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Не найдено ни одного корректного ID.')],
        ephemeral: true,
      });
    }

    if (ids.length > MAX_TARGETS) {
      return interaction.reply({
        embeds: [buildErrorEmbed(`Максимум ${MAX_TARGETS} ID за раз.`)],
        ephemeral: true,
      });
    }

    const perms = checkBotPermissions(interaction.guild, 'ban');
    if (!perms.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У бота недостаточно прав для бана.')],
        ephemeral: true,
      });
    }

    await interaction.deferReply();

    let success = 0;
    let failed = 0;

    for (const id of ids) {
      try {
        await interaction.guild.members.ban(id, { reason });
        await createInfraction({
          guildId: interaction.guild.id,
          userId: id,
          moderatorId: interaction.user.id,
          reason,
          type: 'massban',
          durationMs: null,
        });
        success++;
      } catch {
        failed++;
      }
    }

    const embed = buildModerationEmbed({
      action: 'massban',
      moderator: interaction.user,
      reason,
      extra: [
        { label: 'Забанено', value: String(success) },
        { label: 'Ошибок', value: String(failed) },
      ],
    });

    await logAction(interaction.guild, embed);
    return interaction.editReply({ embeds: [embed] });
  },
};
