'use strict';

const crypto = require('crypto');

const store = new Map();
const TTL_MS = 1000 * 60 * 2; // токен живёт 2 минуты

function createPending(data) {
  const token = crypto.randomBytes(4).toString('hex');
  store.set(token, data);
  setTimeout(() => store.delete(token), TTL_MS).unref();
  return token;
}

function getPending(token) {
  return store.get(token) ?? null;
}

function deletePending(token) {
  store.delete(token);
}

module.exports = { createPending, getPending, deletePending };
