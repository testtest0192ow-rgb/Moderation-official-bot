'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { logAction } = require('../../systems/moderation/logger');
const { getById, getActive, revoke } = require('../../database/moderation/infractions');
const { removeWarn, getActiveWarns } = require('../../database/moderation/warns');
const { removeWarnRoleIfClear } = require('../../systems/moderation/role-manager');
const { clearScheduled } = require('../../systems/moderation/scheduler');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unwarn')
    .setDescription('Снять предупреждение по ID')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addStringOption((opt) =>
      opt.setName('id').setDescription('ID предупреждения').setRequired(true)),

  async execute(interaction) {
    const infractionId = interaction.options.getString('id');

    const infraction = await getById(infractionId);
    if (!infraction || infraction.type !== 'warn' || infraction.guildId !== interaction.guild.id) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Предупреждение с таким ID не найдено.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (!infraction.active) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Это предупреждение уже снято.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    await removeWarn(infraction.infractionId, interaction.user.id);

    const targetMember = await interaction.guild.members.fetch(infraction.userId).catch(() => null);
    if (targetMember) {
      const remaining = await getActiveWarns(interaction.guild.id, infraction.userId);

      if (remaining.length === 0) {
        // Варнов не осталось — снимаем и таймер временной роли "Предупреждение", если висит
        const pendingRole = await getActive(interaction.guild.id, infraction.userId, 'warnRole');
        for (const item of pendingRole) {
          clearScheduled(item.infractionId);
          await revoke(item.infractionId, interaction.user.id);
        }
      }

      await removeWarnRoleIfClear(targetMember, remaining.length);
    }

    const embed = buildModerationEmbed({
      action: 'unwarn',
      user: { id: infraction.userId },
      moderator: interaction.user,
      infractionId: infraction.infractionId,
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
