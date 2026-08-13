'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { logAction } = require('../../systems/moderation/logger');
const { createInfraction } = require('../../database/moderation/infractions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lockdown')
    .setDescription('Заблокировать канал (запретить писать @everyone)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Причина блокировки').setRequired(false)),

  async execute(interaction) {
    const reason = interaction.options.getString('причина') ?? 'Причина не указана';
    const channel = interaction.channel;
    const everyone = interaction.guild.roles.everyone;

    const current = channel.permissionOverwrites.cache.get(everyone.id);
    if (current?.deny.has(PermissionFlagsBits.SendMessages)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Этот канал уже заблокирован.')],
        ephemeral: true,
      });
    }

    try {
      await channel.permissionOverwrites.edit(everyone, { SendMessages: false }, { reason });
    } catch (err) {
      console.error('[lockdown] Ошибка:', err);
      return interaction.reply({
        embeds: [buildErrorEmbed('Не удалось заблокировать канал — ошибка Discord API.')],
        ephemeral: true,
      });
    }

    const infraction = await createInfraction({
      guildId: interaction.guild.id,
      userId: interaction.client.user.id, // канал, не пользователь — но поле обязательно
      moderatorId: interaction.user.id,
      reason,
      type: 'lockdown',
      meta: { channelId: channel.id },
    });

    const embed = buildModerationEmbed({
      action: 'lockdown',
      moderator: interaction.user,
      reason,
      infractionId: infraction.infractionId,
      extra: [{ label: 'Канал', value: `${channel}` }],
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
