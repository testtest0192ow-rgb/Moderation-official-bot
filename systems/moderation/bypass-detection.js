'use strict';

const { getActiveMute } = require('../../database/moderation/mutes');
const { getActiveVoiceMute } = require('../../database/moderation/voice-mutes');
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

module.exports = {
  reapplyMuteOnJoin,
  reapplyVoiceMuteOnConnect,
};
