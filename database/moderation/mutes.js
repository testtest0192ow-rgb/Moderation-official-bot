'use strict';

/**
 * Тонкая обёртка над infractions.js для type='mute'.
 * По этому же шаблону делаешь warns.js, bans.js, voice-mutes.js,
 * shadow-mutes.js, nicknames.js — просто меняешь TYPE и добавляешь
 * специфичные поля в meta при вызове createInfraction.
 */
const {
  createInfraction,
  getActive,
  revoke,
} = require('./infractions');

const TYPE = 'mute';

async function createMute({ guildId, userId, moderatorId, reason, durationMs }) {
  return createInfraction({
    guildId,
    userId,
    moderatorId,
    reason,
    durationMs,
    type: TYPE,
  });
}

async function getActiveMute(guildId, userId) {
  const active = await getActive(guildId, userId, TYPE);
  return active[0] ?? null; // мут у юзера может быть только один активный
}

async function removeMute(infractionId, revokedBy) {
  return revoke(infractionId, revokedBy);
}

module.exports = { createMute, getActiveMute, removeMute };
