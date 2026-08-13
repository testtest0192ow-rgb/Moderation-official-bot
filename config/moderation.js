'use strict';

/**
 * Единый конфиг системы модерации.
 * Тут описаны все типы наказаний, их цвета, подписи (label) для эмбедов
 * и параметры авто-наказаний (strikes).
 */

module.exports = {
  // Цвет эмбеда для каждого действия (hex -> int)
  colors: {
    mute:        0xE74C3C, // красный
    unmute:      0x2b2d31,
    vmute:       0xE74C3C,
    vunmute:     0x2b2d31,
    smute:       0xE74C3C,
    sunmute:     0x2b2d31,
    warn:        0xE67E22, // оранжевый
    warnRole:    0xE67E22, // оранжевый — та же роль
    unwarn:      0x2b2d31,
    ban:         0x000000, // чёрный
    unban:       0x2b2d31,
    kick:        0x2b2d31,
    clear:       0x2b2d31,
    nick:        0x2b2d31,
    nickReset:   0x2b2d31,
    roleAdd:     0x2b2d31,
    roleRemove:  0x2b2d31,
    softban:     0x000000, // чёрный
    massban:     0x000000, // чёрный
    lockdown:    0x2b2d31,
    unlock:      0x2b2d31,
    slowmode:    0x2b2d31,
    note:        0x2b2d31,
    error:       0x2b2d31,
  },

  // Заголовки (-# подзаголовок в эмбеде), под каждый экшен свой
  labels: {
    mute: 'Мут',
    unmute: 'Размут',
    vmute: 'Голосовой мут',
    vunmute: 'Голосовой размут',
    smute: 'Скрытый мут',
    sunmute: 'Снятие скрытого мута',
    warn: 'Предупреждение',
    warnRole: 'Предупреждение (роль)',
    unwarn: 'Снятие предупреждения',
    ban: 'Бан',
    unban: 'Разбан',
    kick: 'Кик',
    clear: 'Очистка чата',
    nick: 'Смена никнейма',
    nickReset: 'Сброс никнейма',
    roleAdd: 'Выдача роли',
    roleRemove: 'Снятие роли',
    softban: 'Софтбан',
    massban: 'Массовый бан',
    lockdown: 'Блокировка канала',
    unlock: 'Разблокировка канала',
    slowmode: 'Медленный режим',
    note: 'Заметка',
    infractionEdit: 'Правка причины',
  },

  // Разделитель, который используется в эмбедах (как в примере стиля)
  divider: '────────────────',

  // Роли, которые бот создаёт и выдаёт автоматически
  roles: {
    mute: { name: 'Mute', color: 0xE74C3C },              // красный
    warn: { name: 'Предупреждение', color: 0xE67E22 },    // оранжевый
  },

  // Пороги авто-наказаний по количеству страйков (варнов)
  autoPunishment: {
    enabled: true,
    steps: [
      { strikes: 1, action: 'warnRole', duration: 1000 * 60 * 60 * 4 },    // роль "Предупреждение" на 4ч
      { strikes: 2, action: 'warnRole', duration: 1000 * 60 * 60 * 8 },    // роль "Предупреждение" на 8ч
      { strikes: 3, action: 'mute', duration: 1000 * 60 * 60 * 24 },       // реальный мут на 1 день
      { strikes: 5, action: 'ban', duration: null },                      // перм бан
    ],
  },

  // Сколько времени варн считается активным (0 = бессрочно)
  warnExpireMs: 0,

  // Формат ID инфракшена
  infractionId: {
    length: 6, // например 928193
  },
};
