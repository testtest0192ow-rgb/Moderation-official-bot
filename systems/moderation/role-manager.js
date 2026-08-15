'use strict';

const config = require('../../config/moderation');

/**
 * Находит роль по имени на сервере или создаёт новую с нужным цветом,
 * если её ещё нет. Кэш не нужен — findOrCreate дешёвая операция,
 * а роль всё равно может быть удалена вручную между вызовами.
 */
async function findOrCreateRole(guild, { name, color }) {
  let role = guild.roles.cache.find((r) => r.name === name);
  if (role) return role;

  role = await guild.roles.create({
    name,
    colors: { primaryColor: color },
    reason: `Автосоздание системной роли модерации: ${name}`,
    permissions: [], // без прав — ограничения накладывает native timeout / channel overwrites
  });

  return role;
}

async function getMuteRole(guild) {
  return findOrCreateRole(guild, config.roles.mute);
}

async function getWarnRole(guild) {
  return findOrCreateRole(guild, config.roles.warn);
}

/** Выдать роль @Mute, если бот может управлять ролями */
async function applyMuteRole(member) {
  try {
    const role = await getMuteRole(member.guild);
    if (!member.roles.cache.has(role.id)) {
      await member.roles.add(role, 'Визуальная метка мута');
    }
  } catch (err) {
    console.error('[role-manager] Не удалось выдать роль Mute:', err);
  }
}

/** Снять роль @Mute */
async function removeMuteRole(member) {
  try {
    const role = await getMuteRole(member.guild);
    if (member.roles.cache.has(role.id)) {
      await member.roles.remove(role, 'Снятие визуальной метки мута');
    }
  } catch (err) {
    console.error('[role-manager] Не удалось снять роль Mute:', err);
  }
}

/** Выдать роль @Предупреждение */
async function applyWarnRole(member) {
  try {
    const role = await getWarnRole(member.guild);
    if (!member.roles.cache.has(role.id)) {
      await member.roles.add(role, 'Визуальная метка предупреждения');
    }
  } catch (err) {
    console.error('[role-manager] Не удалось выдать роль Предупреждение:', err);
  }
}

/** Безусловно снять роль @Предупреждение (используется scheduler'ом при истечении срока) */
async function removeWarnRole(member) {
  try {
    const role = await getWarnRole(member.guild);
    if (member.roles.cache.has(role.id)) {
      await member.roles.remove(role, 'Срок предупреждения истёк');
    }
  } catch (err) {
    console.error('[role-manager] Не удалось снять роль Предупреждение:', err);
  }
}

/**
 * Снять роль @Предупреждение — но только если у пользователя
 * больше не осталось активных варнов (передаём их количество извне,
 * чтобы не тянуть сюда лишнюю зависимость от database/warns).
 */
async function removeWarnRoleIfClear(member, activeWarnsCount) {
  if (activeWarnsCount > 0) return;
  await removeWarnRole(member);
}

module.exports = {
  getMuteRole,
  getWarnRole,
  applyMuteRole,
  removeMuteRole,
  applyWarnRole,
  removeWarnRole,
  removeWarnRoleIfClear,
};
