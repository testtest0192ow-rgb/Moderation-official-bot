'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { buildModerationEmbed, buildErrorEmbed } = require('../../systems/moderation/embed-builder');
const { checkBotPermissions, checkSelfTarget } = require('../../systems/moderation/permissions');
const { checkHierarchy } = require('../../systems/moderation/hierarchy');
const { parseDuration } = require('../../utils/format');
const { createMute } = require('../../database/moderation/mutes');
const { createVoiceMute } = require('../../database/moderation/voice-mutes');
const { scheduleNew } = require('../../systems/moderation/scheduler');
const { hasImmunity } = require('../../systems/moderation/immunity');
const { notifyUser } = require('../../systems/moderation/dm-notifier');
const { logAction } = require('../../systems/moderation/logger');
const { applyMuteRole } = require('../../systems/moderation/role-manager');

const MAX_TIMEOUT_MS = 1000 * 60 * 60 * 24 * 28; // ограничение Discord — 28 дней

module.exports = {
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Выдать мут пользователю')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('пользователь').setDescription('Кого замутить').setRequired(true))
    .addStringOption((opt) =>
      opt.setName('срок').setDescription('Например: 4h, 30m, 1d').setRequired(true))
    .addStringOption((opt) =>
      opt
        .setName('тип')
        .setDescription('Что именно замутить (по умолчанию — текст)')
        .setRequired(false)
        .addChoices(
          { name: 'Текст', value: 'text' },
          { name: 'Голос', value: 'voice' },
          { name: 'Текст и голос', value: 'both' }
        ))
    .addStringOption((opt) =>
      opt.setName('причина').setDescription('Причина мута').setMaxLength(500).setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('пользователь');
    const durationRaw = interaction.options.getString('срок');
    const type = interaction.options.getString('тип') ?? 'text';
    const reason = interaction.options.getString('причина') ?? 'Причина не указана';

    const wantsText = type === 'text' || type === 'both';
    const wantsVoice = type === 'voice' || type === 'both';

    const selfCheck = checkSelfTarget(interaction.user.id, target.id, interaction.client.user.id);
    if (!selfCheck.ok) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Нельзя применить это действие к себе или боту.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const durationMs = parseDuration(durationRaw);
    if (!durationMs || (wantsText && durationMs > MAX_TIMEOUT_MS)) {
      return interaction.reply({
        embeds: [buildErrorEmbed('Некорректный срок. Для текстового мута максимум — 28 дней (пример: 4h, 1d, 30m).')],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (wantsText) {
      const perms = checkBotPermissions(interaction.guild, 'mute');
      if (!perms.ok) {
        return interaction.reply({
          embeds: [buildErrorEmbed('У бота недостаточно прав для текстового мута (Moderate Members).')],
          flags: MessageFlags.Ephemeral,
        });
      }
    }
    if (wantsVoice) {
      const perms = checkBotPermissions(interaction.guild, 'vmute');
      if (!perms.ok) {
        return interaction.reply({
          embeds: [buildErrorEmbed('У бота недостаточно прав для голосового мута (Mute Members).')],
          flags: MessageFlags.Ephemeral,
        });
      }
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

    const infractionIds = [];

    if (wantsText) {
      try {
        await targetMember.timeout(durationMs, reason);
      } catch (err) {
        console.error('[mute] Ошибка таймаута:', err);
        return interaction.reply({
          embeds: [buildErrorEmbed('Не удалось выдать текстовый мут — ошибка Discord API.')],
          flags: MessageFlags.Ephemeral,
        });
      }

      await applyMuteRole(targetMember);

      const infraction = await createMute({
        guildId: interaction.guild.id,
        userId: target.id,
        moderatorId: interaction.user.id,
        reason,
        durationMs,
      });

      scheduleNew(interaction.client, infraction);
      infractionIds.push(infraction.infractionId);
    }

    if (wantsVoice) {
      if (targetMember.voice.channelId) {
        await targetMember.voice.setMute(true, reason).catch(() => null);
      }

      const infraction = await createVoiceMute({
        guildId: interaction.guild.id,
        userId: target.id,
        moderatorId: interaction.user.id,
        reason,
        durationMs,
      });

      scheduleNew(interaction.client, infraction);
      infractionIds.push(infraction.infractionId);
    }

    const typeLabel = { text: 'Текст', voice: 'Голос', both: 'Текст и голос' }[type];

    const embed = buildModerationEmbed({
      action: 'mute',
      user: target,
      moderator: interaction.user,
      reason,
      duration: durationMs,
      infractionId: infractionIds[0],
      extra: [
        { label: 'Тип', value: typeLabel },
        ...(infractionIds.length > 1 ? [{ label: 'Доп. ID', value: infractionIds[1] }] : []),
      ],
    });

    await notifyUser({
      guild: interaction.guild,
      user: target,
      action: 'mute',
      reason,
      duration: durationMs,
      infractionId: infractionIds[0],
    });
    await logAction(interaction.guild, embed);

    const undoRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`mod_undo_${infractionIds.join(',')}`)
        .setLabel('Отменить')
        .setStyle(ButtonStyle.Secondary)
    );

    return interaction.reply({ embeds: [embed], components: [undoRow] });
  },
};
