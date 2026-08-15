'use strict';

const { AuditLogEvent, PermissionFlagsBits } = require('discord.js');
const { getSettings } = require('../../database/settings');

// Сколько разрушительных действий от одного человека за какое время
// считается атакой (нюком).
const THRESHOLD = 3;
const WINDOW_MS = 10_000;

const activity = new Map(); // `${guildId}:${executorId}` -> [timestamps]

function key(guildId, executorId) {
  return `${guildId}:${executorId}`;
}

/**
 * Достаёт исполнителя разрушительного действия из журнала аудита —
 * Discord не присылает исполнителя напрямую в событиях удаления
 * канала/роли, только через Audit Log.
 */
async function getExecutorFromAuditLog(guild, auditLogEvent, targetId) {
  try {
    const me = guild.members.me;
    if (!me.permissions.has(PermissionFlagsBits.ViewAuditLog)) return null;

    const logs = await guild.fetchAuditLogs({ type: auditLogEvent, limit: 5 });
    const entry = logs.entries.find((e) => e.target?.id === targetId || e.targetId === targetId);
    if (!entry) return null;

    // Игнорируем записи старше 5 секунд — не про текущее событие
    if (Date.now() - entry.createdTimestamp > 5000) return null;

    return entry.executor;
  } catch {
    return null;
  }
}

/**
 * Регистрирует разрушительное действие и, если превышен порог,
 * лишает исполнителя всех ролей (обрубает права) и уведомляет владельца.
 * Владелец сервера и вайтлист — никогда не триггерят антинюк.
 */
async function checkAction(guild, auditLogEvent, targetId, actionLabel) {
  const settings = await getSettings(guild.id);
  if (!settings.antiNukeEnabled) return;

  const executor = await getExecutorFromAuditLog(guild, auditLogEvent, targetId);
  if (!executor) return;
  if (executor.bot) return; // самого бота и других ботов не трогаем этой проверкой
  if (executor.id === guild.ownerId) return;
  if (settings.antiNukeWhitelistIds.includes(executor.id)) return;

  const k = key(guild.id, executor.id);
  const now = Date.now();
  const timestamps = (activity.get(k) ?? []).filter((t) => now - t < WINDOW_MS);
  timestamps.push(now);
  activity.set(k, timestamps);

  if (timestamps.length < THRESHOLD) return;

  activity.delete(k);
  await respondToNuke(guild, executor, actionLabel, timestamps.length);
}

async function respondToNuke(guild, executor, actionLabel, count) {
  const member = await guild.members.fetch(executor.id).catch(() => null);

  if (member) {
    // Снимаем все роли — обрубает права без необратимого бана,
    // владелец сам решит, что делать дальше (разбан/бан/восстановление)
    await member.roles.set([], 'Антинюк: подозрение на атаку').catch(() => null);
  }

  const owner = await guild.fetchOwner().catch(() => null);
  if (owner) {
    await owner
      .send(
        `## Антинюк сработал\n\n` +
          `На сервере **${guild.name}** пользователь ${executor.tag} (${executor.id}) выполнил ` +
          `${count} действий типа "${actionLabel}" за ${WINDOW_MS / 1000} секунд.\n\n` +
          `С него сняты все роли. Проверь Audit Log и при необходимости забань вручную через /ban.`
      )
      .catch(() => null);
  }
}

module.exports = { checkAction };
