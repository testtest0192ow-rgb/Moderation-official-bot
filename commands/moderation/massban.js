'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions } = require('../../systems/moderation/permissions');
const { hasImmunity } = require('../../systems/moderation/immunity');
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
      opt.setName('причина').setDescription('Причина').setMaxLength(500).setRequired(false)),

  async execute(interaction) {
    const raw = interaction.options.getString('id-список');
    const reason = interaction.options.getString('причина') ?? 'Массовый бан';

    const ids = [...new Set(raw.split(/[\s,]+/).filter((id) => /^\d{17,20}$/.test(id)))];

    if (!ids.length) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Не найдено ни одного корректного ID.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (ids.length > MAX_TARGETS) {
      return interaction.reply({
        embeds: [buildErrorEmbed(`Максимум ${MAX_TARGETS} ID за раз.`)],
        flags: MessageFlags.Ephemeral,
      });
    }

    const perms = checkBotPermissions(interaction.guild, 'ban');
    if (!perms.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У бота недостаточно прав для бана.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply();

    let success = 0;
    let failed = 0;
    let skipped = 0;

    for (const id of ids) {
      try {
        const existingMember = await interaction.guild.members.fetch(id).catch(() => null);
        if (existingMember && (await hasImmunity(interaction.guild.id, existingMember))) {
          skipped++;
          continue;
        }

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

      // Небольшая пауза между банами — Discord режет по rate limit
      // при частых запросах ban подряд, особенно на больших списках.
      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    const embed = buildModerationEmbed({
      action: 'massban',
      moderator: interaction.user,
      reason,
      extra: [
        { label: 'Забанено', value: String(success) },
        { label: 'Пропущено (иммунитет)', value: String(skipped) },
        { label: 'Ошибок', value: String(failed) },
      ],
    });

    await logAction(interaction.guild, embed);
    return interaction.editReply({ embeds: [embed] });
  },
};
