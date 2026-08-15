'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions, checkSelfTarget } = require('../../systems/moderation/permissions');
const { checkHierarchy } = require('../../systems/moderation/hierarchy');
const { hasImmunity } = require('../../systems/moderation/immunity');
const { logAction } = require('../../systems/moderation/logger');
const { createNickChange } = require('../../database/moderation/nicknames');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nick')
    .setDescription('Принудительно сменить никнейм пользователя')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Кому сменить ник').setRequired(true))
    .addStringOption((opt) =>
      opt.setName('никнейм').setDescription('Новый никнейм').setMaxLength(32).setRequired(true))
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Причина смены').setMaxLength(500).setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');
    const newNick = interaction.options.getString('никнейм');
    const reason = interaction.options.getString('причина') ?? 'Причина не указана';

    const selfCheck = checkSelfTarget(interaction.user.id, target.id, interaction.client.user.id);
    if (!selfCheck.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Нельзя применить это действие к себе или боту.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (newNick.length > 32) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Никнейм не может быть длиннее 32 символов.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const perms = checkBotPermissions(interaction.guild, 'nick');
    if (!perms.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У бота недостаточно прав для смены ника.')],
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

    const oldNick = targetMember.nickname ?? targetMember.user.username;

    try {
      await targetMember.setNickname(newNick, reason);
    } catch (err) {
      console.error('[nick] Ошибка:', err);
      return interaction.reply({
        embeds: [buildErrorEmbed('Не удалось сменить ник — ошибка Discord API.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const infraction = await createNickChange({
      guildId: interaction.guild.id,
      userId: target.id,
      moderatorId: interaction.user.id,
      reason,
      oldNick,
      newNick,
    });

    const embed = buildModerationEmbed({
      action: 'nick',
      user: target,
      moderator: interaction.user,
      reason,
      infractionId: infraction.infractionId,
      extra: [
        { label: 'Было', value: oldNick },
        { label: 'Стало', value: newNick },
      ],
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
