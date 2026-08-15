'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { getActiveMute, removeMute } = require('../../database/moderation/mutes');
const { getActiveVoiceMute, removeVoiceMute } = require('../../database/moderation/voice-mutes');
const { clearScheduled } = require('../../systems/moderation/scheduler');
const { removeMuteRole } = require('../../systems/moderation/role-manager');
const { logAction } = require('../../systems/moderation/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('Снять мут с пользователя')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('С кого снять мут').setRequired(true))
    .addStringOption((opt) =>
      opt
        .setName('тип')
        .setDescription('Что снять (по умолчанию — всё активное)')
        .setRequired(false)
        .addChoices(
          { name: 'Текст', value: 'text' },
          { name: 'Голос', value: 'voice' },
          { name: 'Текст и голос', value: 'both' }
        )),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');
    const type = interaction.options.getString('тип') ?? 'both';

    const wantsText = type === 'text' || type === 'both';
    const wantsVoice = type === 'voice' || type === 'both';

    const activeText = wantsText ? await getActiveMute(interaction.guild.id, target.id) : null;
    const activeVoice = wantsVoice ? await getActiveVoiceMute(interaction.guild.id, target.id) : null;

    if (!activeText && !activeVoice) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У этого пользователя нет активного мута выбранного типа.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const targetMember = await interaction.guild.members.fetch(target.id).catch(() => null);
    const removedTypes = [];

    if (activeText) {
      if (targetMember) {
        await targetMember.timeout(null, `Размут — ${interaction.user.tag}`).catch(() => null);
        await removeMuteRole(targetMember);
      }
      await removeMute(activeText.infractionId, interaction.user.id);
      clearScheduled(activeText.infractionId);
      removedTypes.push('Текст');
    }

    if (activeVoice) {
      if (targetMember?.voice.channelId) {
        await targetMember.voice.setMute(false, `Размут — ${interaction.user.tag}`).catch(() => null);
      }
      await removeVoiceMute(activeVoice.infractionId, interaction.user.id);
      clearScheduled(activeVoice.infractionId);
      removedTypes.push('Голос');
    }

    const embed = buildModerationEmbed({
      action: 'unmute',
      user: target,
      moderator: interaction.user,
      infractionId: activeText?.infractionId ?? activeVoice?.infractionId,
      extra: [{ label: 'Снято', value: removedTypes.join(' + ') }],
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed] });
  },
};
