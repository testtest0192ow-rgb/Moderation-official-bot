'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions } = require('../../systems/moderation/permissions');
const { logAction } = require('../../systems/moderation/logger');
const { Infraction, revoke } = require('../../database/moderation/infractions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Разбанить пользователя по ID')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addStringOption((opt) =>
      opt.setName('id').setDescription('Discord ID пользователя').setRequired(true)),

  async execute(interaction) {
    const userId = interaction.options.getString('id');

    if (!/^\d{17,20}$/.test(userId)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Некорректный ID пользователя.')],
        ephemeral: true,
      });
    }

    const perms = checkBotPermissions(interaction.guild, 'ban');
    if (!perms.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У бота недостаточно прав для разбана.')],
        ephemeral: true,
      });
    }

    const banEntry = await interaction.guild.bans.fetch(userId).catch(() => null);
    if (!banEntry) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Этот пользователь не забанен на сервере.')],
        ephemeral: true,
      });
    }

    try {
      await interaction.guild.bans.remove(userId, `Разбан — ${interaction.user.tag}`);
    } catch (err) {
      console.error('[unban] Ошибка:', err);
      return interaction.reply({
        embeds: [buildErrorEmbed('Не удалось разбанить — ошибка Discord API.')],
        ephemeral: true,
      });
    }

    // Закрываем последний активный ban-инфракшен в БД, если он есть
    const activeBan = await Infraction.findOne({
      guildId: interaction.guild.id,
      userId,
      type: 'ban',
      active: true,
    }).sort({ createdAt: -1 });

    if (activeBan) {
      await revoke(activeBan.infractionId, interaction.user.id);
    }

    const embed = buildModerationEmbed({
      action: 'unban',
      user: banEntry.user,
      moderator: interaction.user,
      infractionId: activeBan?.infractionId,
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
