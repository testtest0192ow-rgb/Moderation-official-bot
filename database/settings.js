'use strict';

const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true, index: true },
  logChannelId: { type: String, default: null },
  reportChannelId: { type: String, default: null },
  immunityRoleIds: { type: [String], default: [] },
  dmOnPunishment: { type: Boolean, default: true },

  // Античит-защита сервера — управляется только владельцем
  antiNukeEnabled: { type: Boolean, default: true },
  antiLinkEnabled: { type: Boolean, default: true },
  antiNukeWhitelistIds: { type: [String], default: [] }, // ID модеров, которых антинюк не трогает
});

const Settings = mongoose.model('Settings', settingsSchema);

async function getSettings(guildId) {
  let settings = await Settings.findOne({ guildId });
  if (!settings) settings = await Settings.create({ guildId });
  return settings;
}

async function setLogChannel(guildId, channelId) {
  return Settings.findOneAndUpdate(
    { guildId },
    { logChannelId: channelId },
    { upsert: true, new: true }
  );
}

async function setReportChannel(guildId, channelId) {
  return Settings.findOneAndUpdate(
    { guildId },
    { reportChannelId: channelId },
    { upsert: true, new: true }
  );
}

async function addImmunityRole(guildId, roleId) {
  return Settings.findOneAndUpdate(
    { guildId },
    { $addToSet: { immunityRoleIds: roleId } },
    { upsert: true, new: true }
  );
}

async function removeImmunityRole(guildId, roleId) {
  return Settings.findOneAndUpdate(
    { guildId },
    { $pull: { immunityRoleIds: roleId } },
    { upsert: true, new: true }
  );
}

async function setAntiNuke(guildId, enabled) {
  return Settings.findOneAndUpdate(
    { guildId },
    { antiNukeEnabled: enabled },
    { upsert: true, new: true }
  );
}

async function setAntiLink(guildId, enabled) {
  return Settings.findOneAndUpdate(
    { guildId },
    { antiLinkEnabled: enabled },
    { upsert: true, new: true }
  );
}

async function addAntiNukeWhitelist(guildId, userId) {
  return Settings.findOneAndUpdate(
    { guildId },
    { $addToSet: { antiNukeWhitelistIds: userId } },
    { upsert: true, new: true }
  );
}

async function removeAntiNukeWhitelist(guildId, userId) {
  return Settings.findOneAndUpdate(
    { guildId },
    { $pull: { antiNukeWhitelistIds: userId } },
    { upsert: true, new: true }
  );
}

module.exports = {
  Settings,
  getSettings,
  setLogChannel,
  setReportChannel,
  addImmunityRole,
  removeImmunityRole,
  setAntiNuke,
  setAntiLink,
  addAntiNukeWhitelist,
  removeAntiNukeWhitelist,
};
