'use strict';

const { EmbedBuilder } = require('discord.js');
const config = require('../../config/moderation');
const { formatDuration } = require('../../utils/format');

/**
 * Единый билдер модерационных эмбедов.
 *
 * Стиль — нативный markdown-заголовок Discord (## Текст), у него
 * автоматически рисуется тонкая линия-разделитель снизу, без ручных
 * ASCII-дивайдеров. ID снизу — мелким серым subtext (-# ...).
 *
 * Пример:
 * ## Мут
 * (тонкая линия рисуется Discord'ом автоматически)
 *
 * Пользователь — @user
 * Модератор — @mod
 * Причина — спам
 * Срок — 4ч
 *
 * -# ID: 928193
 */
function buildModerationEmbed({
  action,          // 'mute' | 'ban' | 'warn' | ...
  user,            // объект User/GuildMember Discord.js или { toString() }
  moderator,       // объект User/GuildMember
  reason,          // строка причины
  duration,        // мс или null
  infractionId,    // строка/число ID
  extra = [],      // доп. строки вида { label, value }
}) {
  const label = config.labels[action] ?? action;
  const color = config.colors[action] ?? config.colors.mute;

  const lines = [];
  lines.push(`## ${label}`);
  lines.push('');

  if (user) lines.push(`Пользователь — ${toMention(user)}`);
  if (moderator) lines.push(`Модератор — ${toMention(moderator)}`);
  if (reason) lines.push(`Причина — ${reason}`);
  if (duration !== undefined && duration !== null) {
    lines.push(`Срок — ${formatDuration(duration)}`);
  }

  for (const item of extra) {
    lines.push(`${item.label} — ${item.value}`);
  }

  if (infractionId) {
    lines.push('');
    lines.push(`-# ID: ${infractionId}`);
  }

  return new EmbedBuilder()
    .setColor(color)
    .setDescription(lines.join('\n'));
}

/**
 * Эмбед ошибки — тот же стиль, без ID.
 */
function buildErrorEmbed(message) {
  return new EmbedBuilder()
    .setColor(config.colors.error)
    .setDescription([`## Ошибка`, '', message].join('\n'));
}

/**
 * Эмбед подтверждения действия (confirm/cancel интеракции).
 */
function buildConfirmEmbed({ action, user, reason, duration }) {
  const label = config.labels[action] ?? action;

  const lines = [`## Подтверждение — ${label}`, ''];
  if (user) lines.push(`Пользователь — ${toMention(user)}`);
  if (reason) lines.push(`Причина — ${reason}`);
  if (duration !== undefined && duration !== null) {
    lines.push(`Срок — ${formatDuration(duration)}`);
  }

  return new EmbedBuilder()
    .setColor(config.colors.mute)
    .setDescription(lines.join('\n'));
}

function toMention(entity) {
  if (typeof entity === 'string') return entity;
  if (entity.id) return `<@${entity.id}>`;
  return String(entity);
}

module.exports = {
  buildModerationEmbed,
  buildErrorEmbed,
  buildConfirmEmbed,
};
