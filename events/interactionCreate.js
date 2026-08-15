'use strict';

const { MessageFlags } = require('discord.js');
const { buildErrorEmbed } = require('../systems/moderation/embed-builder');

// Обработчики кнопок/меню, подключённые по префиксу customId.
// Порядок важен — более специфичные префиксы выше.
const componentHandlers = [
  require('../interactions/moderation/confirm/confirm'),
  require('../interactions/moderation/confirm/cancel'),
  require('../interactions/moderation/confirm/quick-undo'),
  require('../interactions/moderation/history/page'),
  require('../interactions/moderation/history/menu'),
  require('../interactions/report/status'),
];

// Обработчики отправленных модальных окон (форм), тоже по префиксу customId.
const modalHandlers = [require('../interactions/report/modal-submit')];

module.exports = {
  name: 'interactionCreate',

  async execute(interaction) {
    try {
      // Слэш-команды
      if (interaction.isChatInputCommand()) {
        const command = interaction.client.commands.get(interaction.commandName);
        if (!command) return;
        return command.execute(interaction);
      }

      // Кнопки и select-меню
      if (interaction.isButton() || interaction.isStringSelectMenu()) {
        const handler = componentHandlers.find((h) =>
          interaction.customId.startsWith(h.customId)
        );
        if (!handler) return;
        return handler.execute(interaction);
      }

      // Отправленные модальные окна (например форма /report)
      if (interaction.isModalSubmit()) {
        const handler = modalHandlers.find((h) => interaction.customId.startsWith(h.customId));
        if (!handler) return;
        return handler.execute(interaction);
      }
    } catch (err) {
      console.error('[interactionCreate] Необработанная ошибка:', err);

      const errorReply = { embeds: [buildErrorEmbed('Произошла непредвиденная ошибка.')], flags: MessageFlags.Ephemeral };

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(errorReply).catch(() => null);
      } else {
        await interaction.reply(errorReply).catch(() => null);
      }
    }
  },
};
