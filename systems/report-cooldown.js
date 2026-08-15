'use strict';

const COOLDOWN_MS = 60_000;
const lastReportAt = new Map(); // userId -> timestamp, сбрасывается при рестарте — не критично

function secondsLeft(userId) {
  const lastAt = lastReportAt.get(userId);
  if (!lastAt) return 0;
  const left = COOLDOWN_MS - (Date.now() - lastAt);
  return left > 0 ? Math.ceil(left / 1000) : 0;
}

function markReported(userId) {
  lastReportAt.set(userId, Date.now());
}

module.exports = { secondsLeft, markReported };
