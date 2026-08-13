'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config/moderation');
const { discordTimestamp } = require('../../utils/format');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('serverinfo')
    .setDescription('Информация о сервере'),

  async execute(interaction) {
    const guild = interaction.guild;
    await guild.members.fetch(); // актуальный count

    const lines = [config.divider, '-# Информация о сервере', ''];
    lines.push(`Название: ${guild.name}`);
    lines.push(`Владелец: <@${guild.ownerId}>`);
    lines.push(`Создан: ${discordTimestamp(guild.createdAt, 'D')}`);
    lines.push(`Участников: ${guild.memberCount}`);
    lines.push(`Ролей: ${guild.roles.cache.size}`);
    lines.push(`Каналов: ${guild.channels.cache.size}`);
    lines.push(`Уровень буста: ${guild.premiumTier} (${guild.premiumSubscriptionCount ?? 0} бустов)`);
    lines.push(config.divider);

    const embed = new EmbedBuilder()
      .setColor(config.colors.mute)
      .setThumbnail(guild.iconURL({ size: 256 }))
      .setDescription(lines.join('\n'));

    return interaction.reply({ embeds: [embed] });
  },
};
