// IST scheduler: which stream slots are due now, deduped per day.
// Pure functions (testable); bot.js owns the timer + execution.
"use strict";
const { istParts, validTime } = require("./config");

function dueSlots(config, store, date = new Date()) {
  if (config.killSwitch) return [];
  const { date: today, time } = istParts(date, config.timezone);
  const due = [];
  for (const s of Object.values(config.streams)) {
    if (!s.enabled) continue;
    for (const t of s.times) {
      if (!validTime(t) || t !== time) continue;
      const key = `${s.name}:${today}:${t}`;
      if (!store.hasRun(key)) due.push({ stream: s, slotTime: t, today, key });
    }
  }
  return due;
}
module.exports = { dueSlots };
