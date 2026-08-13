'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkSelfTarget } = require('../../systems/moderation/permissions');
const { checkHierarchy } = require('../../systems/moderation/hierarchy');
const { hasImmunity } = require('../../systems/moderation/immunity');
const { logAction } = require('../../systems/moderation/logger');
const { parseDuration } = require('../../utils/format');
const { createShadowMute } = require('../../database/moderation/shadow-mutes');
const { scheduleNew } = require('../../systems/moderation/scheduler');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('smute')
    .setDescription('Выдать скрытый мут (сообщения удаляются незаметно)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Кого замутить').setRequired(true))
    .addStringOption((opt) =>
      opt.setName('срок').setDescription('Например: 1h, 30m (пусто — бессрочно)').setRequired(false))
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Причина мута').setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');
    const durationRaw = interaction.options.getString('срок');
    const reason = interaction.options.getString('причина') ?? 'Причина не указана';

    const selfCheck = checkSelfTarget(interaction.user.id, target.id, interaction.client.user.id);
    if (!selfCheck.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Нельзя применить это действие к себе или боту.')],
        ephemeral: true,
      });
    }

    let durationMs = null;
    if (durationRaw) {
      durationMs = parseDuration(durationRaw);
      if (!durationMs) {
        return interaction.reply({
          embeds: [buildErrorEmbed('Некорректный срок (пример: 1h, 30m).')],
          ephemeral: true,
        });
      }
    }

    const targetMember = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (!targetMember) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Пользователь не найден на сервере.')],
        ephemeral: true,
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
        ephemeral: true,
      });
    }

    if (await hasImmunity(interaction.guild.id, targetMember)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('У этого пользователя иммунитет к наказаниям.')],
        ephemeral: true,
      });
    }

    const infraction = await createShadowMute({
      guildId: interaction.guild.id,
      userId: target.id,
      moderatorId: interaction.user.id,
      reason,
      durationMs,
    });

    scheduleNew(interaction.client, infraction);

    // Ответ модератору — обычный эмбед. Пользователь ничего не узнаёт,
    // потому что этот ответ виден только вызвавшему команду.
    const embed = buildModerationEmbed({
      action: 'smute',
      user: target,
      moderator: interaction.user,
      reason,
      duration: durationMs,
      infractionId: infraction.infractionId,
    });

    await logAction(interaction.guild, embed);
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
