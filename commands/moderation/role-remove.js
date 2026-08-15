'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions } = require('../../systems/moderation/permissions');
const { logAction } = require('../../systems/moderation/logger');
const { createInfraction } = require('../../database/moderation/infractions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('role-remove')
    .setDescription('Снять роль с пользователя')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('С кого снять роль').setRequired(true))
    .addRoleOption((opt) =>
      opt.setName('роль').setDescription('Какую роль снять').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');
    const role = interaction.options.getRole('роль');

    if (role.managed) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Эта роль управляется интеграцией (бот/буст) — снять вручную нельзя.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const perms = checkBotPermissions(interaction.guild, 'role');
    if (!perms.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У бота недостаточно прав для управления ролями.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const botMember = interaction.guild.members.me;
    if (role.position >= botMember.roles.highest.position) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Роль бота ниже снимаемой роли — переставь роль бота выше.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (
      interaction.guild.ownerId !== interaction.member.id &&
      role.position >= interaction.member.roles.highest.position
    ) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Нельзя снять роль выше или равную своей.')],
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

    if (!targetMember.roles.cache.has(role.id)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У пользователя нет этой роли.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    try {
      await targetMember.roles.remove(role, `Снято — ${interaction.user.tag}`);
    } catch (err) {
      console.error('[role-remove] Ошибка:', err);
      return interaction.reply({
        embeds: [buildErrorEmbed('Не удалось снять роль — ошибка Discord API.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const infraction = await createInfraction({
      guildId: interaction.guild.id,
      userId: target.id,
      moderatorId: interaction.user.id,
      reason: `Снята роль ${role.name}`,
      type: 'roleRemove',
      meta: { roleId: role.id, roleName: role.name },
    });

    const embed = buildModerationEmbed({
      action: 'roleRemove',
      user: target,
      moderator: interaction.user,
      infractionId: infraction.infractionId,
      extra: [{ label: 'Роль', value: `${role}` }],
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
