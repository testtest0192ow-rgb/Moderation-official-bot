'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { logAction } = require('../../systems/moderation/logger');

const MAX_SLOWMODE = 21600; // 6 часов — лимит Discord

module.exports = {
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Установить медленный режим в текущем канале')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addIntegerOption((opt) =>
      opt
        .setName('секунды')
        .setDescription('0 — выключить, максимум 21600 (6ч)')
        .setRequired(true)
    ),

  async execute(interaction) {
    const seconds = interaction.options.getInteger('секунды');

    if (seconds < 0 || seconds > MAX_SLOWMODE) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Значение должно быть от 0 до 21600 секунд.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    try {
      await interaction.channel.setRateLimitPerUser(seconds, `Изменено — ${interaction.user.tag}`);
    } catch (err) {
      console.error('[slowmode] Ошибка:', err);
      return interaction.reply({
        embeds: [buildErrorEmbed('Не удалось изменить медленный режим — ошибка Discord API.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const embed = buildModerationEmbed({
      action: 'slowmode',
      moderator: interaction.user,
      extra: [
        { label: 'Канал', value: `${interaction.channel}` },
        { label: 'Интервал', value: seconds === 0 ? 'Выключен' : `${seconds}с` },
      ],
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
