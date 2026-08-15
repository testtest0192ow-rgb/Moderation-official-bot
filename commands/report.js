'use strict';

const {
  SlashCommandBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  MessageFlags,
} = require('discord.js');
const { buildErrorEmbed } = require('../systems/moderation/embed-builder');
const { getSettings } = require('../database/settings');
const { secondsLeft } = require('../systems/report-cooldown');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('report')
    .setDescription('Пожаловаться модераторам на пользователя')
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('На кого жалоба').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');

    if (target.id === interaction.user.id) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Нельзя пожаловаться на самого себя.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (target.bot) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Нельзя пожаловаться на бота.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const wait = secondsLeft(interaction.user.id);
    if (wait > 0) {
      return interaction.reply({
        embeds: [buildErrorEmbed(`Подожди ${wait}с перед следующей жалобой — чтобы не заваливать модераторов спамом.`)],
        flags: MessageFlags.Ephemeral,
      });
    }

    const settings = await getSettings(interaction.guild.id);
    if (!settings.reportChannelId && !settings.logChannelId) {
      return interaction.reply({
        embeds: [
          buildErrorEmbed(
            'Приём жалоб пока не настроен на этом сервере. Попроси администратора выполнить /settings reportchannel.'
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    // customId несёт ID цели жалобы — модалка сама по себе не хранит контекст команды
    const modal = new ModalBuilder()
      .setCustomId(`report_modal_${target.id}`)
      .setTitle(`Жалоба на ${target.username}`.slice(0, 45));

    const whatInput = new TextInputBuilder()
      .setCustomId('what')
      .setLabel('Что произошло')
      .setStyle(TextInputStyle.Paragraph)
      .setPlaceholder('Опиши ситуацию максимально подробно')
      .setMaxLength(1000)
      .setRequired(true);

    const whenInput = new TextInputBuilder()
      .setCustomId('when')
      .setLabel('Когда произошло (время + часовой пояс)')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('Например: 14:30 МСК')
      .setMaxLength(100)
      .setRequired(true);

    modal.addComponents(
      new ActionRowBuilder().addComponents(whatInput),
      new ActionRowBuilder().addComponents(whenInput)
    );

    await interaction.showModal(modal);
  },
};
