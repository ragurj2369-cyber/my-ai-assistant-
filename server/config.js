// Server bot config — env only, no secrets in code.
// Runs on the VPS 24/7 (systemd), so the phone can be off/locked.
"use strict";
const path = require("path");

const bool = (v, d = false) => v == null || v === "" ? d : /^(1|true|yes|on)$/i.test(String(v));
const list = (v, d) => v ? String(v).split(",").map(s => s.trim()).filter(Boolean) : d;

// Each income stream is SEPARATE: own folder, schedule, provider, approval.
// Four apps do the work; Muse (parent) guides/approves. Provider names map
// to api/_lib/providers.js router: claude | chatgpt(openai) | gemini |
// copilot(azure) | groq. If the named provider has no key, router falls back.
const STREAMS = {
  freelancing: { label: "Freelancing (Fiverr etc.)", provider: "claude",
    times: ["09:30", "15:30"], autoPublish: false },
  book:        { label: "Book write + sale", provider: "chatgpt",
    times: ["10:00"], autoPublish: false },
  youtube:     { label: "YouTube video prepare + post", provider: "gemini",
    // 3/day target: 1 Taj tip (existing ~19:16) + 2 trending edits.
    // Second channel name/link unknown -> drafts only until configured.
    times: ["08:00", "13:00", "19:16"], autoPublish: false },
  content:     { label: "Content write + sale", provider: "copilot",
    times: ["11:00"], autoPublish: false },
  picture:     { label: "Picture create + sale", provider: "gemini",
    times: ["12:00"], autoPublish: false },
};

function loadConfig(env = process.env) {
  const root = env.BOT_DATA_DIR || path.join(__dirname, "data");
  const streams = {};
  for (const [name, s] of Object.entries(STREAMS)) {
    const up = name.toUpperCase();
    streams[name] = {
      ...s, name,
      enabled: bool(env[`STREAM_${up}_ENABLED`], true),
      provider: env[`STREAM_${up}_PROVIDER`] || s.provider,
      times: list(env[`STREAM_${up}_TIMES`], s.times),
      // Publishing/selling/messaging NEVER auto-runs unless the owner
      // explicitly flips this env on the server after approving once.
      autoPublish: bool(env[`STREAM_${up}_AUTO_PUBLISH`], false),
      dir: path.join(root, name),
    };
  }
  return {
    root, streams,
    timezone: env.BOT_TIMEZONE || "Asia/Calcutta",
    port: Number(env.BOT_PORT || 8787),
    host: env.BOT_HOST || "127.0.0.1", // Caddy/HTTPS in front; not public raw
    tickMs: Number(env.BOT_TICK_MS || 30000),
    killSwitch: bool(env.ASSISTANT_KILL_SWITCH) || bool(env.BOT_KILL_SWITCH),
    appPassword: env.APP_PASSWORD || env.app_password || "",
    bookPriceInr: Number(env.BOOK_PRICE_INR || 199),
    whatsapp: env.OWNER_WHATSAPP || "917200257369",
    youtubeAutoPost: bool(env.YOUTUBE_AUTO_POST, false),
    youtubeKeys: !!(env.YOUTUBE_CLIENT_ID && env.YOUTUBE_CLIENT_SECRET && env.YOUTUBE_REFRESH_TOKEN),
    env,
  };
}

// IST wall-clock parts without depending on the VPS timezone setting.
function istParts(date = new Date(), timeZone = "Asia/Calcutta") {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone, hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit" }).formatToParts(date);
  const g = t => p.find(x => x.type === t).value;
  return { date: `${g("year")}-${g("month")}-${g("day")}`,
           time: `${g("hour")}:${g("minute")}` };
}
const validTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || "");

module.exports = { STREAMS, loadConfig, istParts, validTime, bool };
