'use strict';

const { createInfraction, getActive, revoke } = require('./infractions');

const TYPE = 'smute';

async function createShadowMute({ guildId, userId, moderatorId, reason, durationMs }) {
  return createInfraction({ guildId, userId, moderatorId, reason, durationMs, type: TYPE });
}

async function getActiveShadowMute(guildId, userId) {
  const active = await getActive(guildId, userId, TYPE);
  return active[0] ?? null;
}

async function removeShadowMute(infractionId, revokedBy) {
  return revoke(infractionId, revokedBy);
}

module.exports = { createShadowMute, getActiveShadowMute, removeShadowMute };
