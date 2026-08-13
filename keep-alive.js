'use strict';

const express = require('express');

/**
 * Render free-тариф "засыпает" без входящего трафика — поэтому нужен
 * HTTP-эндпоинт, который пингует UptimeRobot (или аналог) каждые 5 минут.
 * Запускается автоматически из index.js, отдельно поднимать не нужно.
 */
function startKeepAliveServer() {
  const app = express();
  const port = process.env.PORT || 3000;

  app.get('/', (req, res) => {
    res.status(200).send('Бот работает.');
  });

  app.listen(port, () => {
    console.log(`[keep-alive] HTTP-сервер запущен на порту ${port}`);
  });
}

module.exports = { startKeepAliveServer };
