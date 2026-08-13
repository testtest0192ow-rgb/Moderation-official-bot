'use strict';

const mongoose = require('mongoose');
const { generateInfractionId } = require('../../utils/ids');

/**
 * Единая коллекция инфракшенов. Все типы наказаний (mute, vmute, smute,
 * warn, ban, kick, nick, role) лежат тут же с полем `type` —
 * так делают топовые боты (Dyno/Wick), это удобнее для history/audit,
 * чем 8 разных коллекций.
 *
 * Файлы mutes.js / warns.js / bans.js и т.д. — это просто тонкие обёртки
 * над этой моделью с фильтром по type (см. mutes.js рядом).
 */
const infractionSchema = new mongoose.Schema(
  {
    infractionId: { type: String, required: true, unique: true, index: true },

    guildId:      { type: String, required: true, index: true },
    userId:       { type: String, required: true, index: true },
    moderatorId:  { type: String, required: true },

    type: {
      type: String,
      required: true,
      enum: [
        'mute', 'vmute', 'smute',
        'warn', 'warnRole', 'ban', 'kick', 'softban', 'massban',
        'nick', 'roleAdd', 'roleRemove', 'clear',
        'lockdown', 'unlock', 'slowmode', 'note',
      ],
      index: true,
    },

    reason:   { type: String, default: 'Причина не указана' },

    // Для временных наказаний (mute/vmute/smute/ban)
    durationMs: { type: Number, default: null },
    expiresAt:  { type: Date, default: null, index: true },

    // Активен ли инфракшен сейчас (false после unmute/unban/unwarn)
    active: { type: Boolean, default: true, index: true },

    // Кто и когда снял наказание досрочно
    revokedBy: { type: String, default: null },
    revokedAt: { type: Date, default: null },

    // Доп. метаданные под конкретный тип (например oldNick/newNick, roleId)
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

infractionSchema.index({ guildId: 1, userId: 1, type: 1 });

const Infraction = mongoose.model('Infraction', infractionSchema);

/** Создать новый инфракшен */
async function createInfraction(data) {
  const infractionId = data.infractionId ?? generateInfractionId();
  const expiresAt = data.durationMs ? new Date(Date.now() + data.durationMs) : null;

  return Infraction.create({
    ...data,
    infractionId,
    expiresAt,
  });
}

/** Найти по ID (для команды history/infraction.js) */
async function getById(infractionId) {
  return Infraction.findOne({ infractionId });
}

/** Активные инфракшены пользователя определённого типа */
async function getActive(guildId, userId, type) {
  return Infraction.find({ guildId, userId, type, active: true });
}

/** Вся история пользователя (для history-system.js) */
async function getHistory(guildId, userId, { type, page = 0, perPage = 10 } = {}) {
  const filter = { guildId, userId };
  if (type) filter.type = type;

  return Infraction.find(filter)
    .sort({ createdAt: -1 })
    .skip(page * perPage)
    .limit(perPage);
}

/** Досрочно снять наказание (unmute/unban/unwarn) */
async function revoke(infractionId, revokedBy) {
  return Infraction.findOneAndUpdate(
    { infractionId },
    { active: false, revokedBy, revokedAt: new Date() },
    { new: true }
  );
}

/** Все просроченные, но ещё активные — для scheduler.js при рестарте */
async function getExpiredActive() {
  return Infraction.find({
    active: true,
    expiresAt: { $ne: null, $lte: new Date() },
  });
}

/** Все ещё не истёкшие активные — чтобы пересоздать таймеры при рестарте */
async function getPendingActive() {
  return Infraction.find({
    active: true,
    expiresAt: { $ne: null, $gt: new Date() },
  });
}

/** Изменить причину уже выданного инфракшена (case-edit) */
async function updateReason(infractionId, newReason) {
  return Infraction.findOneAndUpdate({ infractionId }, { reason: newReason }, { new: true });
}

/** Все заметки (type='note') по пользователю */
async function getNotes(guildId, userId) {
  return Infraction.find({ guildId, userId, type: 'note' }).sort({ createdAt: -1 });
}

module.exports = {
  Infraction,
  createInfraction,
  getById,
  getActive,
  getHistory,
  revoke,
  getExpiredActive,
  getPendingActive,
  updateReason,
  getNotes,
};
