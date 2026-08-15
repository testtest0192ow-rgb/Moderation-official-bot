'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { logAction } = require('../../systems/moderation/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('Разблокировать канал')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction) {
    const channel = interaction.channel;
    const everyone = interaction.guild.roles.everyone;

    const current = channel.permissionOverwrites.cache.get(everyone.id);
    if (!current?.deny.has(PermissionFlagsBits.SendMessages)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Этот канал не заблокирован.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    try {
      await channel.permissionOverwrites.edit(
        everyone,
        { SendMessages: null },
        { reason: `Разблокировка — ${interaction.user.tag}` }
      );
    } catch (err) {
      console.error('[unlock] Ошибка:', err);
      return interaction.reply({
        embeds: [buildErrorEmbed('Не удалось разблокировать канал — ошибка Discord API.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const embed = buildModerationEmbed({
      action: 'unlock',
      moderator: interaction.user,
      extra: [{ label: 'Канал', value: `${channel}` }],
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
