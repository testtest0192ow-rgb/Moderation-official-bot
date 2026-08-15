'use strict';

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const express = require('express');
const { Client, GatewayIntentBits, Collection, Partials } = require('discord.js');
const { registerErrorHandlers } = require('./systems/moderation/error-handler');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildBans,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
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

// HTTP сервер для UptimeRobot
const app = express();
const port = process.env.PORT || 10000;

// Корневой эндпоинт для UptimeRobot
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'online',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    bot: {
      ready: client.isReady(),
      user: client.user?.tag || null,
      guilds: client.guilds.cache.size || 0
    }
  });
});

// Health-check эндпоинт
app.get('/health', (req, res) => {
  const isReady = client.isReady();
  const status = isReady ? 200 : 503;
  
  res.status(status).json({
    status: isReady ? 'healthy' : 'unhealthy',
    uptime: process.uptime(),
    bot: {
      ready: isReady,
      user: client.user?.tag || null,
      guilds: client.guilds.cache.size || 0,
      ping: client.ws.ping || null
    },
    timestamp: new Date().toISOString()
  });
});

app.listen(port, () => {
  console.log(`[keep-alive] HTTP-сервер запущен на порту ${port}`);
});

client.login(process.env.DISCORD_TOKEN);
