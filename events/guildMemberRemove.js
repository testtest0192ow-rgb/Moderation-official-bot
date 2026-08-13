'use strict';

const { EmbedBuilder } = require('discord.js');
const config = require('../config/moderation');
const { logAction } = require('../systems/moderation/logger');

module.exports = {
  name: 'guildMemberRemove',

  async execute(member) {
    const embed = new EmbedBuilder()
      .setColor(config.colors.mute)
      .setDescription(
        [config.divider, '-# Участник покинул сервер', '', `Пользователь: ${member.user.tag} (${member.id})`, config.divider].join('\n')
      );

    await logAction(member.guild, embed);
  },
};
