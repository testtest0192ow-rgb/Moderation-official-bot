'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription('Показать аватар пользователя')
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Чей аватар показать').setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь') ?? interaction.user;

    const embed = new EmbedBuilder()
      .setColor(config.colors.mute)
      .setDescription([config.divider, `-# Аватар ${target.username}`, config.divider].join('\n'))
      .setImage(target.displayAvatarURL({ size: 1024 }));

    return interaction.reply({ embeds: [embed] });
  },
};
