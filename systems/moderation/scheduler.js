'use strict';

const {
  getPendingActive,
  getExpiredActive,
  revoke,
} = require('../../database/moderation/infractions');
const { removeMuteRole, removeWarnRole } = require('./role-manager');

// Максимальный setTimeout в Node — ~24.8 дней (2^31-1 мс).
// Если срок наказания больше — тикаем повторно каждые MAX_TIMEOUT_MS,
// пока не останется реальный остаток.
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

const activeTimers = new Map(); // infractionId -> Timeout

/**
 * Инициализация планировщика — вызывать один раз в events/ready.js.
 */
async function initScheduler(client) {
  // 1) То, что уже истекло, пока бот был offline — снимаем сразу
  const expired = await getExpiredActive();
  for (const infraction of expired) {
    await revokeInfraction(client, infraction);
  }

  // 2) То, что ещё активно — заново ставим таймеры
  const pending = await getPendingActive();
  for (const infraction of pending) {
    scheduleRevocation(client, infraction);
  }

  console.log(
    `[scheduler] Инициализирован: снято просроченных — ${expired.length}, восстановлено таймеров — ${pending.length}`
  );
}

/**
 * Ставит таймер на автоснятие конкретного инфракшена.
 * Вызывается и из initScheduler, и сразу после выдачи нового временного наказания.
 */
function scheduleRevocation(client, infraction) {
  const msLeft = new Date(infraction.expiresAt).getTime() - Date.now();
  if (msLeft <= 0) {
    return revokeInfraction(client, infraction);
  }

  clearScheduled(infraction.infractionId);

  const delay = Math.min(msLeft, MAX_TIMEOUT_MS);
  const timer = setTimeout(async () => {
    if (delay < msLeft) {
      // Ещё не время — перепланируем остаток
      return scheduleRevocation(client, infraction);
    }
    await revokeInfraction(client, infraction);
  }, delay);

  timer.unref();
  activeTimers.set(infraction.infractionId, timer);
}

function clearScheduled(infractionId) {
  const timer = activeTimers.get(infractionId);
  if (timer) {
    clearTimeout(timer);
    activeTimers.delete(infractionId);
  }
}

/**
 * Снимает наказание и в Discord, и в БД. Вызывается по таймеру.
 */
async function revokeInfraction(client, infraction) {
  clearScheduled(infraction.infractionId);

  const guild = client.guilds.cache.get(infraction.guildId);
  if (!guild) {
    await revoke(infraction.infractionId, client.user.id);
    return;
  }

  try {
    if (infraction.type === 'mute') {
      const member = await guild.members.fetch(infraction.userId).catch(() => null);
      if (member) {
        await member.timeout(null, 'Срок мута истёк').catch(() => null);
        await removeMuteRole(member);
      }
    }

    if (infraction.type === 'vmute') {
      const member = await guild.members.fetch(infraction.userId).catch(() => null);
      if (member?.voice?.channelId) {
        await member.voice.setMute(false, 'Срок голосового мута истёк').catch(() => null);
      }
    }

    if (infraction.type === 'ban') {
      await guild.bans.remove(infraction.userId, 'Срок бана истёк').catch(() => null);
    }

    if (infraction.type === 'warnRole') {
      const member = await guild.members.fetch(infraction.userId).catch(() => null);
      if (member) await removeWarnRole(member);
    }

    // smute — только флаг в БД, в Discord ничего снимать не нужно
  } catch (err) {
    console.error(`[scheduler] Ошибка снятия наказания ${infraction.infractionId}:`, err);
  }

  await revoke(infraction.infractionId, client.user.id);
}

/**
 * Вызывать сразу после createInfraction для нового временного наказания,
 * чтобы не ждать следующего рестарта бота.
 */
function scheduleNew(client, infraction) {
  if (!infraction.expiresAt) return; // бессрочное — таймер не нужен
  scheduleRevocation(client, infraction);
}

module.exports = { initScheduler, scheduleNew, clearScheduled };
