'use strict';

const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const config = require('../config/moderation');
const { getSettings } = require('../database/settings');
const { buildErrorEmbed } = require('../systems/moderation/embed-builder');

const COOLDOWN_MS = 60_000;
const lastReportAt = new Map(); // userId -> timestamp, сбрасывается при рестарте — не критично для антиспама жалоб

function successEmbed(text) {
  return new EmbedBuilder()
    .setColor(config.colors.mute)
    .setDescription(['## Готово', '', text].join('\n'));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('report')
    .setDescription('Пожаловаться модераторам на пользователя')
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('На кого жалоба').setRequired(true))
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Почему подаёте жалобу').setMaxLength(500).setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');
    const reason = interaction.options.getString('причина');

    const lastAt = lastReportAt.get(interaction.user.id);
    if (lastAt && Date.now() - lastAt < COOLDOWN_MS) {
      const secondsLeft = Math.ceil((COOLDOWN_MS - (Date.now() - lastAt)) / 1000);
      return interaction.reply({
        embeds: [buildErrorEmbed(`Подожди ${secondsLeft}с перед следующей жалобой — чтобы не заваливать модераторов спамом.`)],
        flags: MessageFlags.Ephemeral,
      });
    }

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

    const settings = await getSettings(interaction.guild.id);
    const channelId = settings.reportChannelId ?? settings.logChannelId;

    if (!channelId) {
      return interaction.reply({
        embeds: [
          buildErrorEmbed(
            'Приём жалоб пока не настроен на этом сервере. Попроси администратора выполнить /settings reportchannel.'
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Канал для жалоб настроен некорректно — сообщи об этом администратору.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const reportEmbed = new EmbedBuilder()
      .setColor(config.colors.warn)
      .setDescription(
        [
          '## Новая жалоба',
          '',
          `Автор — ${interaction.user} (${interaction.user.id})`,
          `На кого — ${target} (${target.id})`,
          `Причина — ${reason}`,
        ].join('\n')
      );

    await channel.send({ embeds: [reportEmbed] }).catch(() => null);
    lastReportAt.set(interaction.user.id, Date.now());

    return interaction.reply({
      embeds: [successEmbed('Жалоба отправлена модераторам. Спасибо!')],
      flags: MessageFlags.Ephemeral,
    });
  },
};
