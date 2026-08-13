'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { logAction } = require('../../systems/moderation/logger');
const { getActiveVoiceMute, removeVoiceMute } = require('../../database/moderation/voice-mutes');
const { clearScheduled } = require('../../systems/moderation/scheduler');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('vunmute')
    .setDescription('Снять голосовой мут')
    .setDefaultMemberPermissions(PermissionFlagsBits.MuteMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('С кого снять голосовой мут').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');

    const active = await getActiveVoiceMute(interaction.guild.id, target.id);
    if (!active) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У этого пользователя нет активного голосового мута.')],
        ephemeral: true,
      });
    }

    const targetMember = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (targetMember?.voice.channelId) {
      await targetMember.voice.setMute(false, `Снятие мута — ${interaction.user.tag}`).catch(() => null);
    }

    await removeVoiceMute(active.infractionId, interaction.user.id);
    clearScheduled(active.infractionId);

    const embed = buildModerationEmbed({
      action: 'vunmute',
      user: target,
      moderator: interaction.user,
      infractionId: active.infractionId,
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
