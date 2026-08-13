'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { buildErrorEmbed } = require('../systems/moderation/embed-builder');
const config = require('../config/moderation');
const { EmbedBuilder } = require('discord.js');
const {
  getSettings,
  setLogChannel,
  addImmunityRole,
  removeImmunityRole,
  Settings,
} = require('../database/settings');

function infoEmbed(text) {
  return new EmbedBuilder()
    .setColor(config.colors.mute)
    .setDescription([config.divider, '-# Настройки', '', text, config.divider].join('\n'));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('settings')
    .setDescription('Настройки системы модерации')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((sub) =>
      sub
        .setName('logchannel')
        .setDescription('Задать канал для логов модерации')
        .addChannelOption((opt) =>
          opt
            .setName('канал')
            .setDescription('Канал для логов')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('immunity-add')
        .setDescription('Добавить роль с иммунитетом к наказаниям')
        .addRoleOption((opt) =>
          opt.setName('роль').setDescription('Роль-иммунитет').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('immunity-remove')
        .setDescription('Убрать роль из иммунитета')
        .addRoleOption((opt) =>
          opt.setName('роль').setDescription('Роль').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('dm').setDescription('Включить/выключить DM-уведомления о наказаниях')
        .addBooleanOption((opt) =>
          opt.setName('включено').setDescription('true/false').setRequired(true)
        )
    )
    .addSubcommand((sub) => sub.setName('view').setDescription('Показать текущие настройки')),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'logchannel') {
      const channel = interaction.options.getChannel('канал');
      await setLogChannel(interaction.guild.id, channel.id);
      return interaction.reply({ embeds: [infoEmbed(`Лог-канал установлен: ${channel}`)], ephemeral: true });
    }

    if (sub === 'immunity-add') {
      const role = interaction.options.getRole('роль');
      await addImmunityRole(interaction.guild.id, role.id);
      return interaction.reply({ embeds: [infoEmbed(`Роль ${role} добавлена в иммунитет`)], ephemeral: true });
    }

    if (sub === 'immunity-remove') {
      const role = interaction.options.getRole('роль');
      await removeImmunityRole(interaction.guild.id, role.id);
      return interaction.reply({ embeds: [infoEmbed(`Роль ${role} убрана из иммунитета`)], ephemeral: true });
    }

    if (sub === 'dm') {
      const enabled = interaction.options.getBoolean('включено');
      await Settings.findOneAndUpdate(
        { guildId: interaction.guild.id },
        { dmOnPunishment: enabled },
        { upsert: true }
      );
      return interaction.reply({
        embeds: [infoEmbed(`DM-уведомления ${enabled ? 'включены' : 'выключены'}`)],
        ephemeral: true,
      });
    }

    if (sub === 'view') {
      const settings = await getSettings(interaction.guild.id);
      const lines = [
        `Лог-канал: ${settings.logChannelId ? `<#${settings.logChannelId}>` : 'не задан'}`,
        `DM-уведомления: ${settings.dmOnPunishment ? 'включены' : 'выключены'}`,
        `Immunity-роли: ${
          settings.immunityRoleIds.length
            ? settings.immunityRoleIds.map((id) => `<@&${id}>`).join(', ')
            : 'нет'
        }`,
      ];
      return interaction.reply({ embeds: [infoEmbed(lines.join('\n'))], ephemeral: true });
    }

    return interaction.reply({ embeds: [buildErrorEmbed('Неизвестная подкоманда.')], ephemeral: true });
  },
};
