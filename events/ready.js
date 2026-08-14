'use strict';

const { connectDatabase } = require('../database/connection');
const { initScheduler } = require('../systems/moderation/scheduler');

/**
 * Регистрирует слэш-команды прямо при старте бота — без этого на
 * бесплатном тарифе Render (нет Shell/SSH) команды пришлось бы
 * регистрировать вручную с отдельного компьютера. Так любой редеплой
 * сам синхронизирует список команд с Discord.
 *
 * Если задан GUILD_ID — регистрирует на одном сервере (применяется
 * мгновенно). Без GUILD_ID — регистрирует глобально (может занять
 * до часа, чтобы Discord обновил список у всех клиентов).
 */
async function registerCommands(client) {
  const commandsData = [...client.commands.values()].map((cmd) => cmd.data.toJSON());

  try {
    if (process.env.GUILD_ID) {
      const guild = await client.guilds.fetch(process.env.GUILD_ID);
      await guild.commands.set(commandsData);
      console.log(`[ready] Зарегистрировано ${commandsData.length} команд на сервере ${guild.name}`);
    } else {
      await client.application.commands.set(commandsData);
      console.log(`[ready] Зарегистрировано ${commandsData.length} команд глобально (обновление до часа)`);
    }
  } catch (err) {
    console.error('[ready] Ошибка регистрации команд:', err);
  }
}

module.exports = {
  name: 'ready',
  once: true,

  async execute(client) {
    await connectDatabase();
    await initScheduler(client);
    await registerCommands(client);

    console.log(`[ready] Бот запущен как ${client.user.tag}`);
  },
};
