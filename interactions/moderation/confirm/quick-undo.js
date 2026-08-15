'use strict';

const { PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../../systems/moderation/embed-builder');
const { getById, getActive, revoke } = require('../../../database/moderation/infractions');
const { removeMute } = require('../../../database/moderation/mutes');
const { removeVoiceMute } = require('../../../database/moderation/voice-mutes');
const { removeWarn, getActiveWarns } = require('../../../database/moderation/warns');
const { removeMuteRole, removeWarnRoleIfClear } = require('../../../systems/moderation/role-manager');
const { clearScheduled } = require('../../../systems/moderation/scheduler');
const { logAction } = require('../../../systems/moderation/logger');

/**
 * customId: mod_undo_<infractionId>[,infractionId2]
 * Кнопка появляется на эмбедах /mute и /warn — снимает наказание в один
 * клик. Поддерживает несколько ID через запятую — например, когда /mute
 * выдавался с типом "Текст и голос" сразу создаёт два инфракшена, и кнопка
 * должна снять оба разом.
 */
module.exports = {
  customId: 'mod_undo_',

  async execute(interaction) {
    if (!interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Недостаточно прав для отмены этого действия.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const ids = interaction.customId.replace('mod_undo_', '').split(',').filter(Boolean);
    const removedLabels = [];
    let userId = null;

    for (const infractionId of ids) {
      const infraction = await getById(infractionId);
      if (!infraction || !infraction.active) continue;

      userId = infraction.userId;
      const targetMember = await interaction.guild.members.fetch(infraction.userId).catch(() => null);

      if (infraction.type === 'mute') {
        if (targetMember) {
          await targetMember.timeout(null, `Отмена по кнопке — ${interaction.user.tag}`).catch(() => null);
          await removeMuteRole(targetMember);
        }
        await removeMute(infractionId, interaction.user.id);
        clearScheduled(infractionId);
        removedLabels.push('Текстовый мут');
      }

      if (infraction.type === 'vmute') {
        if (targetMember?.voice.channelId) {
          await targetMember.voice.setMute(false, `Отмена по кнопке — ${interaction.user.tag}`).catch(() => null);
        }
        await removeVoiceMute(infractionId, interaction.user.id);
        clearScheduled(infractionId);
        removedLabels.push('Голосовой мут');
      }

      if (infraction.type === 'warn') {
        await removeWarn(infractionId, interaction.user.id);
        if (targetMember) {
          const remaining = await getActiveWarns(interaction.guild.id, infraction.userId);

          if (remaining.length === 0) {
            const pendingRole = await getActive(interaction.guild.id, infraction.userId, 'warnRole');
            for (const item of pendingRole) {
              clearScheduled(item.infractionId);
              await revoke(item.infractionId, interaction.user.id);
            }
          }

          await removeWarnRoleIfClear(targetMember, remaining.length);
        }
        removedLabels.push('Предупреждение');
      }
    }

    if (!removedLabels.length || !userId) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Наказание уже снято или не найдено.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const embed = buildModerationEmbed({
      action: removedLabels.includes('Предупреждение') ? 'unwarn' : 'unmute',
      user: { id: userId },
      moderator: interaction.user,
      extra: [{ label: 'Снято', value: removedLabels.join(' + ') }],
    });

    await logAction(interaction.guild, embed);

    return interaction.update({ embeds: [embed], components: [] });
  },
};
