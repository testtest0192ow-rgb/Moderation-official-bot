'use strict';

const { createInfraction, getActive, revoke } = require('./infractions');

const TYPE = 'warn';

async function createWarn({ guildId, userId, moderatorId, reason }) {
  return createInfraction({ guildId, userId, moderatorId, reason, type: TYPE });
}

async function getActiveWarns(guildId, userId) {
  return getActive(guildId, userId, TYPE);
}

async function removeWarn(infractionId, revokedBy) {
  return revoke(infractionId, revokedBy);
}

module.exports = { createWarn, getActiveWarns, removeWarn };
