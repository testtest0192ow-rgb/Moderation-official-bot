'use strict';

const { getSettings } = require('../../database/settings');

/**
 * Дублирует эмбед модерационного действия в настроенный лог-канал.
 * Если канал не настроен — тихо ничего не делает.
 */
async function logAction(guild, embed) {
  try {
    const settings = await getSettings(guild.id);
    if (!settings.logChannelId) return;

    const channel = await guild.channels.fetch(settings.logChannelId).catch(() => null);
    if (!channel || !channel.isTextBased()) return;

    await channel.send({ embeds: [embed] });
  } catch (err) {
    console.error('[logger] Ошибка отправки в лог-канал:', err);
  }
}

module.exports = { logAction };
