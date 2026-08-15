'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions } = require('../../systems/moderation/permissions');
const { checkHierarchy } = require('../../systems/moderation/hierarchy');
const { logAction } = require('../../systems/moderation/logger');
const { createNickChange } = require('../../database/moderation/nicknames');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nick-reset')
    .setDescription('Сбросить никнейм пользователя')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Кому сбросить ник').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');

    const perms = checkBotPermissions(interaction.guild, 'nick');
    if (!perms.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У бота недостаточно прав для сброса ника.')],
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

    if (!targetMember.nickname) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У этого пользователя нет кастомного никнейма.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const oldNick = targetMember.nickname;

    try {
      await targetMember.setNickname(null, `Сброс ника — ${interaction.user.tag}`);
    } catch (err) {
      console.error('[nick-reset] Ошибка:', err);
      return interaction.reply({
        embeds: [buildErrorEmbed('Не удалось сбросить ник — ошибка Discord API.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const infraction = await createNickChange({
      guildId: interaction.guild.id,
      userId: target.id,
      moderatorId: interaction.user.id,
      reason: 'Сброс никнейма',
      oldNick,
      newNick: targetMember.user.username,
    });

    const embed = buildModerationEmbed({
      action: 'nickReset',
      user: target,
      moderator: interaction.user,
      infractionId: infraction.infractionId,
      extra: [{ label: 'Было', value: oldNick }],
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
