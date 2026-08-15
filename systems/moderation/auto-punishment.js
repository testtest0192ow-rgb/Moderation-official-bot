'use strict';

const config = require('../../config/moderation');
const { createMute } = require('../../database/moderation/mutes');
const { createInfraction, getActive, revoke } = require('../../database/moderation/infractions');
const { scheduleNew, clearScheduled } = require('./scheduler');
const { applyMuteRole, applyWarnRole } = require('./role-manager');
const { notifyUser } = require('./dm-notifier');

/**
 * Вызывается после каждого нового варна.
 * Смотрит config.autoPunishment.steps и если количество активных
 * варнов совпадает с порогом — применяет соответствующий шаг:
 *
 * - 'warnRole' — временная роль "Предупреждение" (истекает сама по scheduler'у,
 *    реального мута/ограничений не накладывает — это визуальный статус)
 * - 'mute'     — настоящий timeout Discord
 * - 'ban'      — перманентный бан
 *
 * Возвращает применённый шаг ({ action, duration }) или null.
 */
async function applyAutoPunishment({ guild, member, strikesCount, moderatorId }) {
  if (!config.autoPunishment.enabled) return null;

  const step = config.autoPunishment.steps.find((s) => s.strikes === strikesCount);
  if (!step) return null;

  const reason = `Авто-эскалация (${strikesCount} предупреждени${strikesCount === 1 ? 'е' : 'я'})`;

  if (step.action === 'warnRole') {
    // Если с прошлого шага уже висит временная роль (например, 4ч из шага 1) —
    // снимаем её таймер, чтобы не сработал раньше нового (8ч из шага 2).
    const previous = await getActive(guild.id, member.id, 'warnRole');
    for (const old of previous) {
      clearScheduled(old.infractionId);
      await revoke(old.infractionId, moderatorId);
    }

    await applyWarnRole(member);

    const infraction = await createInfraction({
      guildId: guild.id,
      userId: member.id,
      moderatorId,
      reason,
      type: 'warnRole',
      durationMs: step.duration,
    });

    scheduleNew(guild.client, infraction);
  }

  if (step.action === 'mute') {
    await member.timeout(step.duration, reason).catch(() => null);
    await applyMuteRole(member);

    const infraction = await createMute({
      guildId: guild.id,
      userId: member.id,
      moderatorId,
      reason,
      durationMs: step.duration,
    });

    scheduleNew(guild.client, infraction);

    await notifyUser({
      guild,
      user: member.user,
      action: 'mute',
      reason,
      duration: step.duration,
      infractionId: infraction.infractionId,
    });
  }

  if (step.action === 'ban') {
    // DM отправляем ДО бана — после бана у бота не останется общего сервера с юзером
    await notifyUser({ guild, user: member.user, action: 'ban', reason });

    await guild.members.ban(member.id, { reason }).catch(() => null);
    await createInfraction({
      guildId: guild.id,
      userId: member.id,
      moderatorId,
      reason,
      type: 'ban',
      durationMs: null,
    });
  }

  return step;
}

module.exports = { applyAutoPunishment };
