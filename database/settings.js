'use strict';

const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true, index: true },
  logChannelId: { type: String, default: null },
  immunityRoleIds: { type: [String], default: [] },
  dmOnPunishment: { type: Boolean, default: true },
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

module.exports = {
  Settings,
  getSettings,
  setLogChannel,
  addImmunityRole,
  removeImmunityRole,
};
