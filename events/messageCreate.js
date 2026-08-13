'use strict';

const { enforceShadowMute } = require('../systems/moderation/bypass-detection');

module.exports = {
  name: 'messageCreate',

  async execute(message) {
    if (!message.guild) return;
    await enforceShadowMute(message).catch((err) =>
      console.error('[messageCreate] Ошибка enforcement shadow-мута:', err)
    );
  },
};
