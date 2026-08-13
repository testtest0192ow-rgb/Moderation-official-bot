'use strict';

const mongoose = require('mongoose');

let isConnected = false;

/**
 * Подключение к MongoDB. Вызывать один раз при старте бота (ready.js / index.js).
 * MONGO_URI берётся из переменных окружения (задать на Render в Environment).
 */
async function connectDatabase() {
  if (isConnected) return mongoose.connection;

  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI не задан в переменных окружения');
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    maxPoolSize: 10,
  });

  isConnected = true;

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    console.warn('[database] MongoDB отключена, будет переподключение...');
  });

  mongoose.connection.on('error', (err) => {
    console.error('[database] Ошибка соединения:', err);
  });

  console.log('[database] Подключено к MongoDB');
  return mongoose.connection;
}

module.exports = { connectDatabase };
