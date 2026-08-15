'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, MessageFlags } = require('discord.js');
const config = require('../config/moderation');
const {
  getSettings,
  setAntiNuke,
  setAntiLink,
  addAntiNukeWhitelist,
  removeAntiNukeWhitelist,
} = require('../database/settings');

function infoEmbed(text) {
  return new EmbedBuilder()
    .setColor(config.colors.mute)
    .setDescription(['## Антинюк', '', text].join('\n'));
}

/**
 * Команда полностью закрыта для всех, кроме владельца сервера — даже
 * администраторы её не видят в списке (setDefaultMemberPermissions
 * стоит на Administrator для базовой видимости, но выполнение
 * проверяется отдельно по ownerId).
 */
module.exports = {
  data: new SlashCommandBuilder()
    .setName('antinuke')
    .setDescription('Защита сервера от атак — только для владельца')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((sub) => sub.setName('status').setDescription('Показать текущее состояние защиты'))
    .addSubcommand((sub) =>
      sub
        .setName('toggle')
        .setDescription('Включить/выключить антинюк')
        .addBooleanOption((opt) => opt.setName('включено').setDescription('true/false').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('antilink')
        .setDescription('Включить/выключить авто-удаление скам-ссылок')
        .addBooleanOption((opt) => opt.setName('включено').setDescription('true/false').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('whitelist-add')
        .setDescription('Добавить доверенного модератора в исключения антинюка')
        .addUserOption((opt) => opt.setName('пользователь').setDescription('Кого добавить').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('whitelist-remove')
        .setDescription('Убрать из исключений антинюка')
        .addUserOption((opt) => opt.setName('пользователь').setDescription('Кого убрать').setRequired(true))
    ),

  async execute(interaction) {
    if (interaction.user.id !== interaction.guild.ownerId) {
      return interaction.reply({
        embeds: [infoEmbed('Эта команда доступна только владельцу сервера.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === 'toggle') {
      const enabled = interaction.options.getBoolean('включено');
      await setAntiNuke(interaction.guild.id, enabled);
      return interaction.reply({
        embeds: [infoEmbed(`Антинюк ${enabled ? 'включён' : 'выключен'}`)],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'antilink') {
      const enabled = interaction.options.getBoolean('включено');
      await setAntiLink(interaction.guild.id, enabled);
      return interaction.reply({
        embeds: [infoEmbed(`Авто-удаление скам-ссылок ${enabled ? 'включено' : 'выключено'}`)],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'whitelist-add') {
      const user = interaction.options.getUser('пользователь');
      await addAntiNukeWhitelist(interaction.guild.id, user.id);
      return interaction.reply({
        embeds: [infoEmbed(`${user} добавлен в исключения антинюка`)],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'whitelist-remove') {
      const user = interaction.options.getUser('пользователь');
      await removeAntiNukeWhitelist(interaction.guild.id, user.id);
      return interaction.reply({
        embeds: [infoEmbed(`${user} убран из исключений антинюка`)],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'status') {
      const settings = await getSettings(interaction.guild.id);
      const lines = [
        `Антинюк — ${settings.antiNukeEnabled ? 'включён' : 'выключен'}`,
        `Антилинк (скам-ссылки) — ${settings.antiLinkEnabled ? 'включён' : 'выключен'}`,
        `Исключения — ${
          settings.antiNukeWhitelistIds.length
            ? settings.antiNukeWhitelistIds.map((id) => `<@${id}>`).join(', ')
            : 'нет'
        }`,
      ];
      return interaction.reply({ embeds: [infoEmbed(lines.join('\n'))], flags: MessageFlags.Ephemeral });
    }
  },
};
