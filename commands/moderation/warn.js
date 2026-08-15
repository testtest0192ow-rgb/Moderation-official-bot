'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkSelfTarget } = require('../../systems/moderation/permissions');
const { checkHierarchy } = require('../../systems/moderation/hierarchy');
const { createWarn, getActiveWarns } = require('../../database/moderation/warns');
const { applyAutoPunishment } = require('../../systems/moderation/auto-punishment');
const { hasImmunity } = require('../../systems/moderation/immunity');
const { notifyUser } = require('../../systems/moderation/dm-notifier');
const { logAction } = require('../../systems/moderation/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Выдать предупреждение пользователю')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Кому выдать варн').setRequired(true))
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Причина предупреждения').setMaxLength(500).setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');
    const reason = interaction.options.getString('причина');

    const selfCheck = checkSelfTarget(interaction.user.id, target.id, interaction.client.user.id);
    if (!selfCheck.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Нельзя применить это действие к себе или боту.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const targetMember = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (!targetMember) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Пользователь не найден на сервере.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const hierarchy = checkHierarchy(
      interaction.guild,
      interaction.member,
      targetMember,
      interaction.guild.members.me
    );
    if (!hierarchy.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Недостаточно прав по иерархии ролей для этого действия.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (await hasImmunity(interaction.guild.id, targetMember)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У этого пользователя иммунитет к наказаниям.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const infraction = await createWarn({
      guildId: interaction.guild.id,
      userId: target.id,
      moderatorId: interaction.user.id,
      reason,
    });

    const activeWarns = await getActiveWarns(interaction.guild.id, target.id);

    const embed = buildModerationEmbed({
      action: 'warn',
      user: target,
      moderator: interaction.user,
      reason,
      infractionId: infraction.infractionId,
      extra: [{ label: 'Всего предупреждений', value: String(activeWarns.length) }],
    });

    await notifyUser({
      guild: interaction.guild,
      user: target,
      action: 'warn',
      reason,
      infractionId: infraction.infractionId,
    });
    await logAction(interaction.guild, embed);

    const undoRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`mod_undo_${infraction.infractionId}`)
        .setLabel('Отменить')
        .setStyle(ButtonStyle.Secondary)
    );

    await interaction.reply({ embeds: [embed], components: [undoRow] });

    // Авто-эскалация: 1 варн → роль "Предупреждение" 4ч, 2 → роль 8ч, 3 → мут 1д, 5 → бан
    const appliedStep = await applyAutoPunishment({
      guild: interaction.guild,
      member: targetMember,
      strikesCount: activeWarns.length,
      moderatorId: interaction.client.user.id,
    });

    if (appliedStep) {
      const autoEmbed = buildModerationEmbed({
        action: appliedStep.action,
        user: target,
        moderator: interaction.client.user,
        reason: `Авто-наказание за ${activeWarns.length} предупреждени${activeWarns.length === 1 ? 'е' : 'я'}`,
        duration: appliedStep.duration,
      });
      await interaction.followUp({ embeds: [autoEmbed] });
    }
  },
};
