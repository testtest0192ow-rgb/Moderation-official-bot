'use strict';

const { connectDatabase } = require('../database/connection');
const { initScheduler } = require('../systems/moderation/scheduler');

module.exports = {
  name: 'ready',
  once: true,

  async execute(client) {
    await connectDatabase();
    await initScheduler(client);

    console.log(`[ready] Бот запущен как ${client.user.tag}`);
  },
};
