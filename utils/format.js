'use strict';

/**
 * Парсит строку вида "4h", "30m", "1d" в миллисекунды.
 * Поддержка: s, m, h, d, w
 */
function parseDuration(input) {
  if (!input) return null;
  const match = String(input).trim().match(/^(\d+)\s*(s|m|h|d|w)$/i);
  if (!match) return null;

  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();

  const multipliers = {
    s: 1000,
    m: 1000 * 60,
    h: 1000 * 60 * 60,
    d: 1000 * 60 * 60 * 24,
    w: 1000 * 60 * 60 * 24 * 7,
  };

  return value * multipliers[unit];
}

/**
 * Форматирует миллисекунды в короткий вид ("4ч", "30м", "1д")
 * — именно так, как в примере эмбеда.
 */
function formatDuration(ms) {
  if (!ms || ms <= 0) return 'Навсегда';

  const units = [
    { label: 'д', ms: 1000 * 60 * 60 * 24 },
    { label: 'ч', ms: 1000 * 60 * 60 },
    { label: 'м', ms: 1000 * 60 },
    { label: 'с', ms: 1000 },
  ];

  const parts = [];
  let remaining = ms;

  for (const unit of units) {
    const amount = Math.floor(remaining / unit.ms);
    if (amount > 0) {
      parts.push(`${amount}${unit.label}`);
      remaining -= amount * unit.ms;
    }
    if (parts.length === 2) break; // не более двух единиц, чтобы не захламлять
  }

  return parts.length ? parts.join(' ') : '0с';
}

/**
 * Дискорд-таймстемп: <t:unix:R> и т.п.
 */
function discordTimestamp(date, style = 'R') {
  const unix = Math.floor(new Date(date).getTime() / 1000);
  return `<t:${unix}:${style}>`;
}

module.exports = {
  parseDuration,
  formatDuration,
  discordTimestamp,
};
