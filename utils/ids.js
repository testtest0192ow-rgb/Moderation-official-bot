'use strict';

const config = require('../config/moderation');

/**
 * Генерирует числовой ID инфракшена (как в примере: 928193).
 * Уникальность проверяется на уровне БД (unique index),
 * тут просто рандом нужной длины.
 */
function generateInfractionId() {
  const length = config.infractionId.length;
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length) - 1;
  return String(Math.floor(min + Math.random() * (max - min + 1)));
}

module.exports = { generateInfractionId };
