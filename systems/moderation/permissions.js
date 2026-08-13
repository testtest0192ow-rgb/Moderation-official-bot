'use strict';

const { PermissionFlagsBits } = require('discord.js');

const REQUIRED_BOT_PERMS = {
  mute: [PermissionFlagsBits.ModerateMembers],
  vmute: [PermissionFlagsBits.MuteMembers],
  ban: [PermissionFlagsBits.BanMembers],
  kick: [PermissionFlagsBits.KickMembers],
  clear: [PermissionFlagsBits.ManageMessages],
  nick: [PermissionFlagsBits.ManageNicknames],
  role: [PermissionFlagsBits.ManageRoles],
};

/**
 * Проверяет, что у бота есть нужные права для действия.
 * Возвращает { ok: boolean, missing: string[] }
 */
function checkBotPermissions(guild, action) {
  const perms = REQUIRED_BOT_PERMS[action] ?? [];
  const me = guild.members.me;
  const missing = perms.filter((p) => !me.permissions.has(p));
  return { ok: missing.length === 0, missing };
}

/**
 * Проверяет, что автор команды не пытается наказать сам себя или бота.
 */
function checkSelfTarget(authorId, targetId, botId) {
  if (targetId === authorId) return { ok: false, reason: 'self' };
  if (targetId === botId) return { ok: false, reason: 'bot' };
  return { ok: true };
}

module.exports = { checkBotPermissions, checkSelfTarget };
