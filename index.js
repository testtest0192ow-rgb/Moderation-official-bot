'use strict';

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { Client, GatewayIntentBits, Collection, Partials } = require('discord.js');
const { registerErrorHandlers } = require('./systems/moderation/error-handler');
const { startKeepAliveServer } = require('./keep-alive');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildBans, // устарело в новых версиях discord.js — см. примечание в README
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, // нужен антилинку — читает текст сообщений на скам-ссылки
  ],
  partials: [Partials.GuildMember, Partials.User],
});

client.commands = new Collection();

// Автозагрузка команд из commands/ (включая вложенные папки moderation/, utility/)
function loadCommands(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      loadCommands(fullPath);
      continue;
    }

    if (!entry.name.endsWith('.js')) continue;

    const command = require(fullPath);
    if (!command?.data || !command?.execute) {
      console.warn(`[commands] Пропущен файл без data/execute: ${fullPath}`);
      continue;
    }

    client.commands.set(command.data.name, command);
  }
}

// Автозагрузка событий из events/
function loadEvents(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.name.endsWith('.js')) continue;

    const event = require(path.join(dir, entry.name));
    if (!event?.name || !event?.execute) {
      console.warn(`[events] Пропущен файл без name/execute: ${entry.name}`);
      continue;
    }

    if (event.once) {
      client.once(event.name, (...args) => event.execute(...args, client));
    } else {
      client.on(event.name, (...args) => event.execute(...args, client));
    }
  }
}

loadCommands(path.join(__dirname, 'commands'));
loadEvents(path.join(__dirname, 'events'));

registerErrorHandlers(client);
startKeepAliveServer();

client.login(process.env.DISCORD_TOKEN);
