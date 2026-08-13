'use strict';

const { createInfraction, getActive, revoke } = require('./infractions');

const TYPE = 'vmute';

async function createVoiceMute({ guildId, userId, moderatorId, reason, durationMs }) {
  return createInfraction({ guildId, userId, moderatorId, reason, durationMs, type: TYPE });
}

async function getActiveVoiceMute(guildId, userId) {
  const active = await getActive(guildId, userId, TYPE);
  return active[0] ?? null;
}

async function removeVoiceMute(infractionId, revokedBy) {
  return revoke(infractionId, revokedBy);
}

module.exports = { createVoiceMute, getActiveVoiceMute, removeVoiceMute };
