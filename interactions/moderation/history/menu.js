'use strict';

const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { buildErrorEmbed } = require('../../../systems/moderation/embed-builder');
const { renderHistoryPage } = require('../../../systems/moderation/history-system');

/**
 * customId: hist_menu_<userId>
 */
module.exports = {
  customId: 'hist_menu_',

  async execute(interaction) {
    const userId = interaction.customId.replace('hist_menu_', '');
    const type = interaction.values[0]; // 'all' | 'mute' | 'warn' | ...

    const { embed, hasNext } = await renderHistoryPage({
      guildId: interaction.guild.id,
      userId,
      type,
      page: 0,
    });

    if (!embed) {
      return interaction.update({
        embeds: [buildErrorEmbed('Записей с таким фильтром не найдено.')],
        components: [interaction.message.components[0]],
      });
    }

    const buttonsRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`hist_page_${userId}_${type}_0_prev`)
        .setLabel('Назад')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true),
      new ButtonBuilder()
        .setCustomId(`hist_page_${userId}_${type}_0_next`)
        .setLabel('Далее')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!hasNext)
    );

    const menuRow = interaction.message.components[0];

    return interaction.update({ embeds: [embed], components: [menuRow, buttonsRow] });
  },
};
