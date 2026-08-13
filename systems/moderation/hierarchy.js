'use strict';

/**
 * Сравнивает позицию ролей автора команды, бота и цели.
 * Возвращает { ok, reason } где reason: 'target_higher' | 'target_equal' | 'bot_lower' | 'target_owner'
 */
function checkHierarchy(guild, authorMember, targetMember, botMember) {
  if (targetMember.id === guild.ownerId) {
    return { ok: false, reason: 'target_owner' };
  }

  const authorTop = authorMember.roles.highest.position;
  const targetTop = targetMember.roles.highest.position;
  const botTop = botMember.roles.highest.position;

  // Овнера сервера пропускаем мимо проверки с автором
  if (guild.ownerId !== authorMember.id) {
    if (targetTop > authorTop) return { ok: false, reason: 'target_higher' };
    if (targetTop === authorTop) return { ok: false, reason: 'target_equal' };
  }

  if (targetTop >= botTop) return { ok: false, reason: 'bot_lower' };

  return { ok: true };
}

module.exports = { checkHierarchy };
