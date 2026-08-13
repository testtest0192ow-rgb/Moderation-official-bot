'use strict';

const { Infraction } = require('../database/moderation/infractions');
const { generateInfractionId } = require('../utils/ids');

/**
 * Срабатывает на ЛЮБОЙ бан на сервере — включая выданный вручную через
 * настройки Discord, минуя команды бота. Если инфракшена для этого
 * бана ещё нет в БД — создаём с moderatorId='unknown', чтобы история
 * оставалась полной даже при ручных действиях модераторов.
 */
module.exports = {
  name: 'guildBanAdd',

  async execute(ban) {
    const existing = await Infraction.findOne({
      guildId: ban.guild.id,
      userId: ban.user.id,
      type: 'ban',
      active: true,
    });

    if (existing) return; // бан уже зафиксирован через команду бота

    await Infraction.create({
      infractionId: generateInfractionId(),
      guildId: ban.guild.id,
      userId: ban.user.id,
      moderatorId: 'unknown',
      type: 'ban',
      reason: ban.reason ?? 'Выдано через настройки сервера (не через бота)',
    });
  },
};
