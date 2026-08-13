'use strict';

const { PermissionFlagsBits } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../../systems/moderation/embed-builder');
const { getById } = require('../../../database/moderation/infractions');
const { removeMute } = require('../../../database/moderation/mutes');
const { removeWarn, getActiveWarns } = require('../../../database/moderation/warns');
const { removeMuteRole, removeWarnRoleIfClear } = require('../../../systems/moderation/role-manager');
const { clearScheduled } = require('../../../systems/moderation/scheduler');
const { logAction } = require('../../../systems/moderation/logger');

/**
 * customId: mod_undo_<infractionId>
 * Кнопка появляется прямо на эмбеде /mute и /warn — снимает наказание
 * в один клик, без повторного набора команды с ID.
 */
module.exports = {
  customId: 'mod_undo_',

  async execute(interaction) {
    if (!interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Недостаточно прав для отмены этого действия.')],
        ephemeral: true,
      });
    }

    const infractionId = interaction.customId.replace('mod_undo_', '');
    const infraction = await getById(infractionId);

    if (!infraction || !infraction.active) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Наказание уже снято или не найдено.')],
        ephemeral: true,
      });
    }

    const targetMember = await interaction.guild.members.fetch(infraction.userId).catch(() => null);

    if (infraction.type === 'mute') {
      if (targetMember) {
        await targetMember.timeout(null, `Отмена по кнопке — ${interaction.user.tag}`).catch(() => null);
        await removeMuteRole(targetMember);
      }
      await removeMute(infractionId, interaction.user.id);
      clearScheduled(infractionId);
    }

    if (infraction.type === 'warn') {
      await removeWarn(infractionId, interaction.user.id);
      if (targetMember) {
        const remaining = await getActiveWarns(interaction.guild.id, infraction.userId);
        await removeWarnRoleIfClear(targetMember, remaining.length);
      }
    }

    const undoAction = infraction.type === 'mute' ? 'unmute' : 'unwarn';
    const embed = buildModerationEmbed({
      action: undoAction,
      user: { id: infraction.userId },
      moderator: interaction.user,
      infractionId,
      extra: [{ label: 'Отменено через', value: 'Кнопку на эмбеде' }],
    });

    await logAction(interaction.guild, embed);

    return interaction.update({ embeds: [embed], components: [] });
  },
};
