'use strict';

const { getSettings } = require('../../database/settings');
const { buildModerationEmbed } = require('./embed-builder');

/**
 * Шлёт пользователю в ЛС эмбед о наказании — если включено в настройках
 * и если у пользователя открыты ЛС от участников сервера.
 * Всегда вызывать ДО самого наказания (кика/бана) — иначе бот
 * потеряет общий сервер с пользователем и не сможет написать.
 */
async function notifyUser({ guild, user, action, reason, duration, infractionId }) {
  const settings = await getSettings(guild.id);
  if (!settings.dmOnPunishment) return;

  const embed = buildModerationEmbed({
    action,
    reason,
    duration,
    infractionId,
    extra: [{ label: 'Сервер', value: guild.name }],
  });

  await user.send({ embeds: [embed] }).catch(() => null); // ЛС закрыты — просто пропускаем
}

module.exports = { notifyUser };
