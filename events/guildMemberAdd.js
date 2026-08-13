'use strict';

const { reapplyMuteOnJoin } = require('../systems/moderation/bypass-detection');

module.exports = {
  name: 'guildMemberAdd',

  async execute(member) {
    await reapplyMuteOnJoin(member).catch((err) =>
      console.error('[guildMemberAdd] Ошибка реаплая мута:', err)
    );
  },
};
