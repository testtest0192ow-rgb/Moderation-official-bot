'use strict';

const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { buildErrorEmbed } = require('../../../systems/moderation/embed-builder');
const { renderHistoryPage } = require('../../../systems/moderation/history-system');

/**
 * customId: hist_page_<userId>_<type>_<page>_<dir>
 * dir: 'prev' | 'next'
 */
module.exports = {
  customId: 'hist_page_',

  async execute(interaction) {
    const [, , userId, type, pageStr, dir] = interaction.customId.split('_');
    let page = parseInt(pageStr, 10);
    page = dir === 'next' ? page + 1 : Math.max(page - 1, 0);

    const { embed, hasNext } = await renderHistoryPage({
      guildId: interaction.guild.id,
      userId,
      type,
      page,
    });

    if (!embed) {
      return interaction.update({
        embeds: [buildErrorEmbed('Больше записей нет.')],
        components: [],
      });
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`hist_page_${userId}_${type}_${page}_prev`)
        .setLabel('Назад')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(page === 0),
      new ButtonBuilder()
        .setCustomId(`hist_page_${userId}_${type}_${page}_next`)
        .setLabel('Далее')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!hasNext)
    );

    // Строка с select-меню фильтра остаётся как есть — берём её из исходного сообщения
    const menuRow = interaction.message.components[0];

    return interaction.update({ embeds: [embed], components: [menuRow, row] });
  },
};
