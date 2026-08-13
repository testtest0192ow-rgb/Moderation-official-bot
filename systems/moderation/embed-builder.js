'use strict';

const { EmbedBuilder } = require('discord.js');
const config = require('../../config/moderation');
const { formatDuration } = require('../../utils/format');

/**
 * Единый билдер модерационных эмбедов.
 *
 * Стиль (пример):
 * ────────────────
 * -# Мут
 *
 * Пользователь: @user
 * Модератор: @mod
 * Причина: спам
 * Срок: 4ч
 * ────────────────
 * ID: 928193
 *
 * Всё собирается в description — без title/footer/fields,
 * чтобы держать минималистичный вид без лишних отступов Discord.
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
  const divider = config.divider;

  const lines = [];
  lines.push(divider);
  lines.push(`-# ${label}`);
  lines.push('');

  if (user) lines.push(`Пользователь: ${toMention(user)}`);
  if (moderator) lines.push(`Модератор: ${toMention(moderator)}`);
  if (reason) lines.push(`Причина: ${reason}`);
  if (duration !== undefined && duration !== null) {
    lines.push(`Срок: ${formatDuration(duration)}`);
  }

  for (const item of extra) {
    lines.push(`${item.label}: ${item.value}`);
  }

  lines.push(divider);
  if (infractionId) lines.push(`ID: ${infractionId}`);

  return new EmbedBuilder()
    .setColor(color)
    .setDescription(lines.join('\n'));
}

/**
 * Эмбед ошибки — тот же стиль, без ID.
 */
function buildErrorEmbed(message) {
  const divider = config.divider;
  return new EmbedBuilder()
    .setColor(config.colors.error)
    .setDescription([divider, '-# Ошибка', '', message, divider].join('\n'));
}

/**
 * Эмбед подтверждения действия (confirm/cancel интеракции).
 */
function buildConfirmEmbed({ action, user, reason, duration }) {
  const label = config.labels[action] ?? action;
  const divider = config.divider;

  const lines = [divider, `-# Подтверждение: ${label}`, ''];
  if (user) lines.push(`Пользователь: ${toMention(user)}`);
  if (reason) lines.push(`Причина: ${reason}`);
  if (duration !== undefined && duration !== null) {
    lines.push(`Срок: ${formatDuration(duration)}`);
  }
  lines.push(divider);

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
