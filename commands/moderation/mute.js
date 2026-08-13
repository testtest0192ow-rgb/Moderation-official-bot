'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions, checkSelfTarget } = require('../../systems/moderation/permissions');
const { checkHierarchy } = require('../../systems/moderation/hierarchy');
const { parseDuration } = require('../../utils/format');
const { createMute } = require('../../database/moderation/mutes');
const { scheduleNew } = require('../../systems/moderation/scheduler');
const { hasImmunity } = require('../../systems/moderation/immunity');
const { notifyUser } = require('../../systems/moderation/dm-notifier');
const { logAction } = require('../../systems/moderation/logger');
const { applyMuteRole } = require('../../systems/moderation/role-manager');

const MAX_TIMEOUT_MS = 1000 * 60 * 60 * 24 * 28; // ограничение Discord — 28 дней

module.exports = {
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Выдать мут пользователю')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Кого замутить').setRequired(true))
    .addStringOption((opt) =>
      opt.setName('срок').setDescription('Например: 4h, 30m, 1d').setRequired(true))
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Причина мута').setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');
    const durationRaw = interaction.options.getString('срок');
    const reason = interaction.options.getString('причина') ?? 'Причина не указана';

    const selfCheck = checkSelfTarget(interaction.user.id, target.id, interaction.client.user.id);
    if (!selfCheck.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Нельзя применить это действие к себе или боту.')],
        ephemeral: true,
      });
    }

    const durationMs = parseDuration(durationRaw);
    if (!durationMs || durationMs > MAX_TIMEOUT_MS) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Некорректный срок. Максимум — 28 дней (пример: 4h, 1d, 30m).')],
        ephemeral: true,
      });
    }

    const perms = checkBotPermissions(interaction.guild, 'mute');
    if (!perms.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У бота недостаточно прав для мута (Modify Members / Timeout).')],
        ephemeral: true,
      });
    }

    const targetMember = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (!targetMember) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Пользователь не найден на сервере.')],
        ephemeral: true,
      });
    }

    const hierarchy = checkHierarchy(
      interaction.guild,
      interaction.member,
      targetMember,
      interaction.guild.members.me
    );
    if (!hierarchy.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Недостаточно прав по иерархии ролей для этого действия.')],
        ephemeral: true,
      });
    }

    if (await hasImmunity(interaction.guild.id, targetMember)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У этого пользователя иммунитет к наказаниям.')],
        ephemeral: true,
      });
    }

    try {
      await targetMember.timeout(durationMs, reason);
    } catch (err) {
      console.error('[mute] Ошибка таймаута:', err);
      return interaction.reply({
        embeds: [buildErrorEmbed('Не удалось выдать мут — ошибка Discord API.')],
        ephemeral: true,
      });
    }

    await applyMuteRole(targetMember);

    const infraction = await createMute({
      guildId: interaction.guild.id,
      userId: target.id,
      moderatorId: interaction.user.id,
      reason,
      durationMs,
    });

    scheduleNew(interaction.client, infraction);

    const embed = buildModerationEmbed({
      action: 'mute',
      user: target,
      moderator: interaction.user,
      reason,
      duration: durationMs,
      infractionId: infraction.infractionId,
    });

    await notifyUser({
      guild: interaction.guild,
      user: target,
      action: 'mute',
      reason,
      duration: durationMs,
      infractionId: infraction.infractionId,
    });
    await logAction(interaction.guild, embed);

    const undoRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`mod_undo_${infraction.infractionId}`)
        .setLabel('Отменить')
        .setStyle(ButtonStyle.Secondary)
    );

    return interaction.reply({ embeds: [embed], components: [undoRow] });
  },
};
