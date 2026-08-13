'use strict';

const { createInfraction } = require('./infractions');

async function createNickChange({ guildId, userId, moderatorId, reason, oldNick, newNick }) {
  return createInfraction({
    guildId,
    userId,
    moderatorId,
    reason,
    type: 'nick',
    meta: { oldNick, newNick },
  });
}

module.exports = { createNickChange };
