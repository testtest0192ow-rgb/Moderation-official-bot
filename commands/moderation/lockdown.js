'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { logAction } = require('../../systems/moderation/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lockdown')
    .setDescription('Заблокировать канал (запретить писать @everyone)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Причина блокировки').setMaxLength(500).setRequired(false)),

  async execute(interaction) {
    const reason = interaction.options.getString('причина') ?? 'Причина не указана';
    const channel = interaction.channel;
    const everyone = interaction.guild.roles.everyone;

    const current = channel.permissionOverwrites.cache.get(everyone.id);
    if (current?.deny.has(PermissionFlagsBits.SendMessages)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Этот канал уже заблокирован.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    try {
      await channel.permissionOverwrites.edit(everyone, { SendMessages: false }, { reason });
    } catch (err) {
      console.error('[lockdown] Ошибка:', err);
      return interaction.reply({
        embeds: [buildErrorEmbed('Не удалось заблокировать канал — ошибка Discord API.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const embed = buildModerationEmbed({
      action: 'lockdown',
      moderator: interaction.user,
      reason,
      extra: [{ label: 'Канал', value: `${channel}` }],
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
