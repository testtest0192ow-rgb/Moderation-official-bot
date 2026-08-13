'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config/moderation');
const { discordTimestamp } = require('../../utils/format');
const { getHistory } = require('../../database/moderation/infractions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Информация о пользователе')
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('О ком показать инфо').setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь') ?? interaction.user;
    const member = await interaction.guild.members.fetch(target.id).catch(() => null);

    const history = await getHistory(interaction.guild.id, target.id, { perPage: 1000, page: 0 });
    const activeCount = history.filter((i) => i.active).length;

    const lines = [config.divider, '-# Информация о пользователе', ''];
    lines.push(`Пользователь: ${target}`);
    lines.push(`ID: ${target.id}`);
    lines.push(`Аккаунт создан: ${discordTimestamp(target.createdAt, 'D')}`);
    if (member) {
      lines.push(`На сервере с: ${discordTimestamp(member.joinedAt, 'D')}`);
      lines.push(`Роли: ${member.roles.cache.size - 1}`);
    }
    lines.push(`Всего наказаний: ${history.length} (активных: ${activeCount})`);
    lines.push(config.divider);

    const embed = new EmbedBuilder()
      .setColor(config.colors.mute)
      .setThumbnail(target.displayAvatarURL({ size: 256 }))
      .setDescription(lines.join('\n'));

    return interaction.reply({ embeds: [embed] });
  },
};
