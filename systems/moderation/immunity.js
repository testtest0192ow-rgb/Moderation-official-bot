'use strict';

const { getSettings } = require('../../database/settings');

/**
 * Проверяет, есть ли у цели роль-иммунитет (модеры/админы, которых
 * нельзя наказать вообще, даже если формально ниже по иерархии).
 */
async function hasImmunity(guildId, targetMember) {
  const settings = await getSettings(guildId);
  if (!settings.immunityRoleIds.length) return false;

  return targetMember.roles.cache.some((role) => settings.immunityRoleIds.includes(role.id));
}

module.exports = { hasImmunity };
