'use strict';

const { EmbedBuilder } = require('discord.js');
const config = require('../../config/moderation');
const { getHistory } = require('../../database/moderation/infractions');
const { discordTimestamp } = require('../../utils/format');

const PER_PAGE = 5;

/**
 * Собирает эмбед со страницей истории. Используется и в history.js,
 * и в interactions/moderation/history/page.js (кнопки Назад/Далее).
 */
async function renderHistoryPage({ guildId, userId, type, page }) {
  const filterType = type && type !== 'all' ? type : undefined;

  const items = await getHistory(guildId, userId, { type: filterType, page, perPage: PER_PAGE });
  const nextItems = await getHistory(guildId, userId, { type: filterType, page: page + 1, perPage: 1 });

  if (!items.length) {
    return { embed: null, hasNext: false };
  }

  const lines = [config.divider, `-# История наказаний — страница ${page + 1}`, ''];

  for (const item of items) {
    const label = config.labels[item.type] ?? item.type;
    const status = item.active ? 'активно' : 'снято';
    lines.push(
      `${label} · ${discordTimestamp(item.createdAt, 'd')} · ${status} · ID: ${item.infractionId}`
    );
    lines.push(`  Причина: ${item.reason}`);
  }

  lines.push(config.divider);

  const embed = new EmbedBuilder()
    .setColor(config.colors.mute)
    .setDescription(lines.join('\n'));

  return { embed, hasNext: nextItems.length > 0 };
}

module.exports = { renderHistoryPage, PER_PAGE };
