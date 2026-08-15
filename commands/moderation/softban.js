'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions, checkSelfTarget } = require('../../systems/moderation/permissions');
const { checkHierarchy } = require('../../systems/moderation/hierarchy');
const { hasImmunity } = require('../../systems/moderation/immunity');
const { notifyUser } = require('../../systems/moderation/dm-notifier');
const { logAction } = require('../../systems/moderation/logger');
const { createInfraction } = require('../../database/moderation/infractions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('softban')
    .setDescription('Забанить и сразу разбанить — чистит сообщения, не блокирует вход навсегда')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Кого софтбанить').setRequired(true))
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Причина').setMaxLength(500).setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');
    const reason = interaction.options.getString('причина') ?? 'Причина не указана';

    const selfCheck = checkSelfTarget(interaction.user.id, target.id, interaction.client.user.id);
    if (!selfCheck.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Нельзя применить это действие к себе или боту.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const perms = checkBotPermissions(interaction.guild, 'ban');
    if (!perms.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У бота недостаточно прав для софтбана.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const targetMember = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (targetMember) {
      const hierarchy = checkHierarchy(
        interaction.guild,
        interaction.member,
        targetMember,
        interaction.guild.members.me
      );
      if (!hierarchy.ok) {
        return interaction.reply({
          embeds: [buildErrorEmbed('Недостаточно прав по иерархии ролей для этого действия.')],
          flags: MessageFlags.Ephemeral,
        });
      }

      if (await hasImmunity(interaction.guild.id, targetMember)) {
        return interaction.reply({
          embeds: [buildErrorEmbed('У этого пользователя иммунитет к наказаниям.')],
          flags: MessageFlags.Ephemeral,
        });
      }
    }

    await notifyUser({ guild: interaction.guild, user: target, action: 'softban', reason });

    try {
      // Удаляем сообщения за последние 7 дней, затем сразу разбаниваем
      await interaction.guild.members.ban(target.id, { reason, deleteMessageSeconds: 7 * 24 * 60 * 60 });
      await interaction.guild.bans.remove(target.id, 'Софтбан — автоматический разбан');
    } catch (err) {
      console.error('[softban] Ошибка:', err);
      return interaction.reply({
        embeds: [buildErrorEmbed('Не удалось выполнить софтбан — ошибка Discord API.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const infraction = await createInfraction({
      guildId: interaction.guild.id,
      userId: target.id,
      moderatorId: interaction.user.id,
      reason,
      type: 'softban',
      durationMs: null,
      active: false, // софтбан по сути мгновенно закрыт — блокировки входа нет
    });

    const embed = buildModerationEmbed({
      action: 'softban',
      user: target,
      moderator: interaction.user,
      reason,
      infractionId: infraction.infractionId,
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
