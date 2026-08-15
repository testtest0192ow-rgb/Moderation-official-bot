'use strict';

const { AuditLogEvent } = require('discord.js');
const { checkAction } = require('../systems/moderation/anti-nuke');

module.exports = {
  name: 'roleDelete',

  async execute(role) {
    await checkAction(role.guild, AuditLogEvent.RoleDelete, role.id, 'удаление роли').catch((err) =>
      console.error('[roleDelete] Ошибка антинюка:', err)
    );
  },
};
