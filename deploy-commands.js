'use strict';

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');

function collectCommands(dir) {
  const commands = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      commands.push(...collectCommands(fullPath));
      continue;
    }

    if (!entry.name.endsWith('.js')) continue;

    const command = require(fullPath);
    if (command?.data) commands.push(command.data.toJSON());
  }

  return commands;
}

async function main() {
  const commands = collectCommands(path.join(__dirname, 'commands'));
  const rest = new REST().setToken(process.env.DISCORD_TOKEN);

  console.log(`[deploy] Регистрирую ${commands.length} команд...`);

  // GUILD_ID задан — регистрируем только на одном сервере (мгновенно, для разработки).
  // GUILD_ID не задан — регистрируем глобально (до часа на применение).
  const route = process.env.GUILD_ID
    ? Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID)
    : Routes.applicationCommands(process.env.CLIENT_ID);

  await rest.put(route, { body: commands });

  console.log('[deploy] Готово.');
}

main().catch((err) => {
  console.error('[deploy] Ошибка регистрации команд:', err);
  process.exit(1);
});
