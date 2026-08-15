'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions, checkSelfTarget } = require('../../systems/moderation/permissions');
const { checkHierarchy } = require('../../systems/moderation/hierarchy');
const { createInfraction } = require('../../database/moderation/infractions');
const { hasImmunity } = require('../../systems/moderation/immunity');
const { notifyUser } = require('../../systems/moderation/dm-notifier');
const { logAction } = require('../../systems/moderation/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Кикнуть пользователя с сервера')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Кого кикнуть').setRequired(true))
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Причина кика').setMaxLength(500).setRequired(false)),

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

    const perms = checkBotPermissions(interaction.guild, 'kick');
    if (!perms.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У бота недостаточно прав для кика.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const targetMember = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (!targetMember) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Пользователь не найден на сервере.')],
        flags: MessageFlags.Ephemeral,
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
        flags: MessageFlags.Ephemeral,
      });
    }

    if (await hasImmunity(interaction.guild.id, targetMember)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У этого пользователя иммунитет к наказаниям.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    // DM отправляем ДО кика — после кика у бота не останется общего сервера с юзером
    await notifyUser({ guild: interaction.guild, user: target, action: 'kick', reason });

    try {
      await targetMember.kick(reason);
    } catch (err) {
      console.error('[kick] Ошибка:', err);
      return interaction.reply({
        embeds: [buildErrorEmbed('Не удалось кикнуть — ошибка Discord API.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const infraction = await createInfraction({
      guildId: interaction.guild.id,
      userId: target.id,
      moderatorId: interaction.user.id,
      reason,
      type: 'kick',
      durationMs: null,
    });

    const embed = buildModerationEmbed({
      action: 'kick',
      user: target,
      moderator: interaction.user,
      reason,
      infractionId: infraction.infractionId,
    });

    await logAction(interaction.guild, embed);

    return interaction.reply({ embeds: [embed] });
  },
};
