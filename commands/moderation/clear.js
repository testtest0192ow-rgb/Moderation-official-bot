'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions } = require('../../systems/moderation/permissions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('clear')
    .setDescription('Удалить сообщения из канала')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((opt) =>
      opt.setName('количество').setDescription('От 1 до 100').setRequired(true))
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Удалить только сообщения этого пользователя').setRequired(false)),

  async execute(interaction) {
    const amount = interaction.options.getInteger('количество');
    const target = interaction.options.getUser('пользователь');

    if (amount < 1 || amount > 100) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Количество должно быть от 1 до 100.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const perms = checkBotPermissions(interaction.guild, 'clear');
    if (!perms.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У бота недостаточно прав для удаления сообщений.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const messages = await interaction.channel.messages.fetch({ limit: 100 });
    const filtered = target
      ? messages.filter((m) => m.author.id === target.id).first(amount)
      : messages.first(amount);

    const deleted = await interaction.channel.bulkDelete(filtered, true).catch(() => null);

    if (!deleted) {
      return interaction.editReply({
        embeds: [buildErrorEmbed('Не удалось удалить сообщения (старше 14 дней нельзя удалить массово).')],
      });
    }

    const embed = buildModerationEmbed({
      action: 'clear',
      moderator: interaction.user,
      extra: [
        { label: 'Удалено сообщений', value: String(deleted.size) },
        { label: 'Канал', value: `${interaction.channel}` },
      ],
    });

    return interaction.editReply({ embeds: [embed] });
  },
};
