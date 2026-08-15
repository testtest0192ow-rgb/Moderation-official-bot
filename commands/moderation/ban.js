'use strict';

const { SlashCommandBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');
const { buildConfirmEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions, checkSelfTarget } = require('../../systems/moderation/permissions');
const { checkHierarchy } = require('../../systems/moderation/hierarchy');
const { hasImmunity } = require('../../systems/moderation/immunity');
const { createPending } = require('../../systems/moderation/pending-actions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Забанить пользователя')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Кого забанить').setRequired(true))
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Причина бана').setMaxLength(500).setRequired(false))
    .addIntegerOption((opt) =>
      opt.setName('удалить_сообщения').setDescription('Удалить сообщения за N дней (0-7)').setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');
    const reason = interaction.options.getString('причина') ?? 'Причина не указана';
    const deleteDays = interaction.options.getInteger('удалить_сообщения') ?? 0;

    const selfCheck = checkSelfTarget(interaction.user.id, target.id, interaction.client.user.id);
    if (!selfCheck.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Нельзя применить это действие к себе или боту.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const perms = checkBotPermissions(interaction.guild, 'ban');
    if (!perms.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У бота недостаточно прав для бана.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const targetMember = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (targetMember) {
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
    }

    // Бан — необратимое и жёсткое действие, поэтому требуем подтверждение кнопкой
    const token = createPending({
      action: 'ban',
      targetId: target.id,
      moderatorId: interaction.user.id,
      reason,
      deleteDays: Math.min(Math.max(deleteDays, 0), 7),
    });

    const embed = buildConfirmEmbed({ action: 'ban', user: target, reason });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`mod_confirm_${token}`)
        .setLabel('Подтвердить')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`mod_cancel_${token}`)
        .setLabel('Отмена')
        .setStyle(ButtonStyle.Secondary)
    );

    return interaction.reply({ embeds: [embed], components: [row] });
  },
};
