'use strict';

const { PermissionFlagsBits } = require('discord.js');
const { getSettings } = require('../../database/settings');
const { logAction } = require('./logger');
const { buildErrorEmbed } = require('./embed-builder');

// Типовые паттерны скам/фишинг-ссылок (поддельные Nitro, Steam-гифты и т.д.).
// Список не претендует на полноту — базовая защита от самых массовых схем.
const SCAM_PATTERNS = [
  /discord-?nitro\b/i,
  /discordgift/i,
  /steamcommunity\.(ru|top|club|xyz|online)/i,
  /dlscord|discrod|dlscrod/i,
  /free-?nitro/i,
];

const LINK_REGEX = /https?:\/\/[^\s]+/gi;

/**
 * Проверяет сообщение на скам-ссылки. Модераторов (ManageMessages) не
 * трогает — считаем, что они постят ссылки осознанно (примеры, доказательства).
 */
async function checkMessage(message) {
  if (message.author.bot) return;
  if (!message.guild) return;
  if (message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) return;

  const settings = await getSettings(message.guild.id);
  if (!settings.antiLinkEnabled) return;

  const links = message.content.match(LINK_REGEX);
  if (!links) return;

  const isScam = links.some((link) => SCAM_PATTERNS.some((pattern) => pattern.test(link)));
  if (!isScam) return;

  await message.delete().catch(() => null);

  const embed = buildErrorEmbed(
    `Обнаружена подозрительная ссылка от ${message.author} в ${message.channel} — сообщение удалено автоматически.`
  );
  await logAction(message.guild, embed);
}

module.exports = { checkMessage };
