'use strict';

const { SlashCommandBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  MessageFlags,
} = require('discord.js');
const { buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { renderHistoryPage } = require('../../systems/moderation/history-system');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('history')
    .setDescription('История наказаний пользователя')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Чью историю показать').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');

    const { embed, hasNext } = await renderHistoryPage({
      guildId: interaction.guild.id,
      userId: target.id,
      type: null,
      page: 0,
    });

    if (!embed) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У этого пользователя нет истории наказаний.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const buttonsRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`hist_page_${target.id}_all_0_prev`)
        .setLabel('Назад')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true),
      new ButtonBuilder()
        .setCustomId(`hist_page_${target.id}_all_0_next`)
        .setLabel('Далее')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!hasNext)
    );

    const menuRow = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`hist_menu_${target.id}`)
        .setPlaceholder('Фильтр по типу')
        .addOptions([
          { label: 'Все', value: 'all' },
          { label: 'Текстовые муты', value: 'mute' },
          { label: 'Голосовые муты', value: 'vmute' },
          { label: 'Предупреждения', value: 'warn' },
          { label: 'Баны', value: 'ban' },
          { label: 'Кики', value: 'kick' },
          { label: 'Смена ника', value: 'nick' },
        ])
    );

    return interaction.reply({ embeds: [embed], components: [menuRow, buttonsRow] });
  },
};
