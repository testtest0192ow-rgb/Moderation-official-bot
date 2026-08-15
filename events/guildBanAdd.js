'use strict';

const { AuditLogEvent } = require('discord.js');
const { Infraction } = require('../database/moderation/infractions');
const { generateInfractionId } = require('../utils/ids');
const { checkAction } = require('../systems/moderation/anti-nuke');

/**
 * Срабатывает на ЛЮБОЙ бан на сервере — включая выданный вручную через
 * настройки Discord, минуя команды бота. Если инфракшена для этого
 * бана ещё нет в БД — создаём с moderatorId='unknown', чтобы история
 * оставалась полной даже при ручных действиях модераторов.
 *
 * Заодно кормит антинюк — массовые баны подряд от одного модератора
 * (например, скомпрометированный аккаунт) тоже считаются атакой.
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

    if (!existing) {
      await Infraction.create({
        infractionId: generateInfractionId(),
        guildId: ban.guild.id,
        userId: ban.user.id,
        moderatorId: 'unknown',
        type: 'ban',
        reason: ban.reason ?? 'Выдано через настройки сервера (не через бота)',
      });
    }

    await checkAction(ban.guild, AuditLogEvent.MemberBanAdd, ban.user.id, 'массовый бан').catch(
      (err) => console.error('[guildBanAdd] Ошибка антинюка:', err)
    );
  },
};
