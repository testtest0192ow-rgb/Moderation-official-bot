'use strict';

const {
  EmbedBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');
const { buildErrorEmbed } = require('../../systems/moderation/embed-builder');

const STATUS_PREFIXES = ['**В работе:**', '**Закрыто:**'];

/**
 * Пересобирает описание эмбеда: убирает предыдущую строку статуса (если
 * была) вместе с пустой строкой перед ней, добавляет новую.
 */
function withStatus(description, statusLine) {
  const lines = description.split('\n');
  const statusIndex = lines.findIndex((l) => STATUS_PREFIXES.some((p) => l.startsWith(p)));

  const base = statusIndex > 0 ? lines.slice(0, statusIndex - 1) : lines;
  return [...base, '', statusLine].join('\n');
}

function buildRow({ claimDisabled, closeDisabled }) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('report_claim')
      .setLabel('Взять в работу')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(claimDisabled),
    new ButtonBuilder()
      .setCustomId('report_close')
      .setLabel('Закрыть')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(closeDisabled)
  );
}

/**
 * Обрабатывает обе кнопки на эмбеде жалобы: "Взять в работу" (report_claim)
 * и "Закрыть" (report_close). Состояние жалобы хранится прямо в самом
 * сообщении — редактируем его эмбед и кнопки, отдельная БД-запись не нужна,
 * жалоба и так живёт одним сообщением в канале.
 */
module.exports = {
  customId: 'report_',

  async execute(interaction) {
    if (!interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Недостаточно прав для работы с жалобами.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const original = interaction.message.embeds[0];

    if (interaction.customId === 'report_claim') {
      const embed = EmbedBuilder.from(original).setDescription(
        withStatus(original.description, `**В работе:** ${interaction.user}`)
      );
      const row = buildRow({ claimDisabled: true, closeDisabled: false });
      return interaction.update({ embeds: [embed], components: [row] });
    }

    if (interaction.customId === 'report_close') {
      const embed = EmbedBuilder.from(original).setDescription(
        withStatus(original.description, `**Закрыто:** ${interaction.user}`)
      );
      const row = buildRow({ claimDisabled: true, closeDisabled: true });
      return interaction.update({ embeds: [embed], components: [row] });
    }
  },
};
