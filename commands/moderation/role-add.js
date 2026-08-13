'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions } = require('../../systems/moderation/permissions');
const { logAction } = require('../../systems/moderation/logger');
const { createInfraction } = require('../../database/moderation/infractions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('role-add')
    .setDescription('Выдать роль пользователю')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Кому выдать роль').setRequired(true))
    .addRoleOption((opt) =>
      opt.setName('роль').setDescription('Какую роль выдать').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');
    const role = interaction.options.getRole('роль');

    const perms = checkBotPermissions(interaction.guild, 'role');
    if (!perms.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У бота недостаточно прав для управления ролями.')],
        ephemeral: true,
      });
    }

    const botMember = interaction.guild.members.me;
    if (role.position >= botMember.roles.highest.position) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Роль бота ниже выдаваемой роли — переставь роль бота выше.')],
        ephemeral: true,
      });
    }

    if (
      interaction.guild.ownerId !== interaction.member.id &&
      role.position >= interaction.member.roles.highest.position
    ) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Нельзя выдать роль выше или равную своей.')],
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

    if (targetMember.roles.cache.has(role.id)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У пользователя уже есть эта роль.')],
        ephemeral: true,
      });
    }

    try {
      await targetMember.roles.add(role, `Выдано — ${interaction.user.tag}`);
    } catch (err) {
      console.error('[role-add] Ошибка:', err);
      return interaction.reply({
        embeds: [buildErrorEmbed('Не удалось выдать роль — ошибка Discord API.')],
        ephemeral: true,
      });
    }

    const infraction = await createInfraction({
      guildId: interaction.guild.id,
      userId: target.id,
      moderatorId: interaction.user.id,
      reason: `Выдана роль ${role.name}`,
      type: 'roleAdd',
      meta: { roleId: role.id, roleName: role.name },
    });

    const embed = buildModerationEmbed({
      action: 'roleAdd',
      user: target,
      moderator: interaction.user,
      infractionId: infraction.infractionId,
      extra: [{ label: 'Роль', value: `${role}` }],
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
