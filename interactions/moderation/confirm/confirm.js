'use strict';

const { buildModerationEmbed, buildErrorEmbed } = require('../../../systems/moderation/embed-builder');
const { getPending, deletePending } = require('../../../systems/moderation/pending-actions');
const { createInfraction } = require('../../../database/moderation/infractions');
const { notifyUser } = require('../../../systems/moderation/dm-notifier');
const { logAction } = require('../../../systems/moderation/logger');

/**
 * customId: mod_confirm_<token>
 */
module.exports = {
  customId: 'mod_confirm_',

  async execute(interaction) {
    const token = interaction.customId.replace('mod_confirm_', '');
    const pending = getPending(token);

    if (!pending) {
      return interaction.update({
        embeds: [buildErrorEmbed('Действие устарело или уже выполнено.')],
        components: [],
      });
    }

    deletePending(token);

    if (pending.action === 'ban') {
      const targetUser = await interaction.client.users.fetch(pending.targetId).catch(() => null);

      // DM отправляем ДО бана — после бана у бота не останется общего сервера с юзером
      if (targetUser) {
        await notifyUser({
          guild: interaction.guild,
          user: targetUser,
          action: 'ban',
          reason: pending.reason,
        });
      }

      try {
        await interaction.guild.members.ban(pending.targetId, {
          reason: pending.reason,
          deleteMessageSeconds: pending.deleteDays * 24 * 60 * 60,
        });
      } catch (err) {
        console.error('[confirm] Ошибка бана:', err);
        return interaction.update({
          embeds: [buildErrorEmbed('Не удалось выполнить бан — ошибка Discord API.')],
          components: [],
        });
      }

      const infraction = await createInfraction({
        guildId: interaction.guild.id,
        userId: pending.targetId,
        moderatorId: pending.moderatorId,
        reason: pending.reason,
        type: 'ban',
        durationMs: null,
      });

      const embed = buildModerationEmbed({
        action: 'ban',
        user: { id: pending.targetId },
        moderator: { id: pending.moderatorId },
        reason: pending.reason,
        infractionId: infraction.infractionId,
      });

      await logAction(interaction.guild, embed);

      return interaction.update({ embeds: [embed], components: [] });
    }

    return interaction.update({
      embeds: [buildErrorEmbed('Неизвестный тип действия.')],
      components: [],
    });
  },
};
