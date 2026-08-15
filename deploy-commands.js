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
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

  console.log(`[deploy] Регистрирую ${commands.length} команд...`);

  // ВСЕГДА глобальная регистрация — на всех серверах
  const route = Routes.applicationCommands(process.env.CLIENT_ID);

  await rest.put(route, { body: commands });

  console.log(`[deploy] ✅ Готово! ${commands.length} команд зарегистрированы глобально.`);
  console.log('[deploy] ⏳ Команды появятся на всех серверах в течение 1 часа.');
}

main().catch((err) => {
  console.error('[deploy] ❌ Ошибка регистрации команд:', err);
  process.exit(1);
});
