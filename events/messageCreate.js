'use strict';

const { checkMessage } = require('../systems/moderation/anti-link');

module.exports = {
  name: 'messageCreate',

  async execute(message) {
    if (!message.guild) return;
    await checkMessage(message).catch((err) =>
      console.error('[messageCreate] Ошибка антилинка:', err)
    );
  },
};
