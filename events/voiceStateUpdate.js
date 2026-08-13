'use strict';

const { reapplyVoiceMuteOnConnect } = require('../systems/moderation/bypass-detection');

module.exports = {
  name: 'voiceStateUpdate',

  async execute(oldState, newState) {
    await reapplyVoiceMuteOnConnect(oldState, newState).catch((err) =>
      console.error('[voiceStateUpdate] Ошибка реаплая голосового мута:', err)
    );
  },
};
