'use strict';

const { getActiveMute } = require('../../database/moderation/mutes');
const { getActiveVoiceMute } = require('../../database/moderation/voice-mutes');
const { getActiveShadowMute } = require('../../database/moderation/shadow-mutes');
const { applyMuteRole } = require('./role-manager');

/**
 * Discord снимает timeout, если пользователь выходит с сервера и заходит
 * заново — это главная дыра в native-мутах. Проверяем при входе и,
 * если в БД есть активный мут, реаплаим оставшийся срок.
 */
async function reapplyMuteOnJoin(member) {
  const active = await getActiveMute(member.guild.id, member.id);
  if (!active) return;

  const msLeft = new Date(active.expiresAt).getTime() - Date.now();
  if (msLeft <= 0) return; // истёк, пока юзера не было — scheduler сам снимет флаг в БД

  await member.timeout(msLeft, 'Восстановление мута после захода на сервер').catch(() => null);
  await applyMuteRole(member);
}

/**
 * Серверный voice-mute тоже сбрасывается при выходе/заходе в некоторых
 * случаях (смена войс-канала после кика из голосового). Проверяем при
 * каждом подключении к войсу.
 */
async function reapplyVoiceMuteOnConnect(oldState, newState) {
  const joinedChannel = !oldState.channelId && newState.channelId;
  const switchedChannel = oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId;
  if (!joinedChannel && !switchedChannel) return;

  const member = newState.member;
  const active = await getActiveVoiceMute(newState.guild.id, member.id);
  if (!active) return;

  if (!newState.serverMute) {
    await newState.setMute(true, 'Восстановление голосового мута').catch(() => null);
  }
}

/**
 * Shadow-мут: сообщение технически отправляется, но бот незаметно удаляет
 * его через короткую случайную задержку — пользователь не сразу понимает,
 * что его никто не видит (в этом и смысл "теневого" мута).
 */
async function enforceShadowMute(message) {
  if (message.author.bot) return;

  const active = await getActiveShadowMute(message.guild.id, message.author.id);
  if (!active) return;

  const delay = 800 + Math.floor(Math.random() * 1200); // 0.8–2с, чтобы выглядело органично
  setTimeout(() => {
    message.delete().catch(() => null);
  }, delay).unref();
}

module.exports = {
  reapplyMuteOnJoin,
  reapplyVoiceMuteOnConnect,
  enforceShadowMute,
};
