'use strict';

const {
  EmbedBuilder,
  MessageFlags,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const config = require('../../config/moderation');
const { getSettings } = require('../../database/settings');
const { buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { markReported } = require('../../systems/report-cooldown');

function successEmbed(text) {
  return new EmbedBuilder()
    .setColor(config.colors.mute)
    .setDescription(['## Готово', '', text].join('\n'));
}

/**
 * customId: report_modal_<targetUserId>
 */
module.exports = {
  customId: 'report_modal_',

  async execute(interaction) {
    const targetId = interaction.customId.replace('report_modal_', '');
    const what = interaction.fields.getTextInputValue('what');
    const when = interaction.fields.getTextInputValue('when');

    const settings = await getSettings(interaction.guild.id);
    const channelId = settings.reportChannelId ?? settings.logChannelId;

    const channel = channelId
      ? await interaction.guild.channels.fetch(channelId).catch(() => null)
      : null;

    if (!channel || !channel.isTextBased()) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Канал для жалоб настроен некорректно — сообщи об этом администратору.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const target = await interaction.client.users.fetch(targetId).catch(() => null);

    const reportEmbed = new EmbedBuilder()
      .setColor(config.colors.warn)
      .setDescription(
        [
          '## Новая жалоба',
          '',
          `Автор — ${interaction.user} (${interaction.user.id})`,
          `На кого — ${target ? `${target} (${target.id})` : targetId}`,
          `Время — ${when}`,
          '',
          `Что произошло —`,
          `> ${what}`,
        ].join('\n')
      );

    const statusRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('report_claim')
        .setLabel('Взять в работу')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('report_close')
        .setLabel('Закрыть')
        .setStyle(ButtonStyle.Secondary)
    );

    await channel.send({ embeds: [reportEmbed], components: [statusRow] }).catch(() => null);
    markReported(interaction.user.id);

    return interaction.reply({
      embeds: [successEmbed('Жалоба отправлена модераторам. Спасибо!')],
      flags: MessageFlags.Ephemeral,
    });
  },
};
