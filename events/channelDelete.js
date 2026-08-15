'use strict';

const { AuditLogEvent } = require('discord.js');
const { checkAction } = require('../systems/moderation/anti-nuke');

module.exports = {
  name: 'channelDelete',

  async execute(channel) {
    if (!channel.guild) return;
    await checkAction(channel.guild, AuditLogEvent.ChannelDelete, channel.id, 'удаление канала').catch(
      (err) => console.error('[channelDelete] Ошибка антинюка:', err)
    );
  },
};
