// Faster replies: small in-memory cache for repeated identical questions.
// Honest limit: on Vercel each serverless instance has its own memory, so
// this only speeds repeats that land on the same warm instance. It is a
// speed bonus, never a correctness requirement — a miss just calls the AI.
// Safety: cache key includes skill + message + history + memory +
// preferences, so a changed context never gets a stale answer. Replies
// with tool actions (save/forget/preference) are never cached, and
// save/forget-style requests skip the cache entirely.
const crypto = require("crypto");

const TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ENTRIES = 50;
const store = new Map(); // key -> { reply, provider, at }

const SKIP_RE = /\b(save|forget|remember|delete|clear)\b|nyabagam|marandhu|save pannu|delete pannu|job add|reminder add|remind me|daily briefing|agent plan|expense|selavu|customer add|calculate|convert|time enna|date enna|innaiku date|bill print|email|calendar|search pannu|google search|photo|schedule|code ezhudhu|github|agent|confirm pannu/i;

function shouldCache(message) {
  return typeof message === "string" && message.trim().length > 0 && !SKIP_RE.test(message);
}

function cacheKey({ skill, message, history, memory, preferences }) {
  const payload = JSON.stringify({
    skill,
    message: String(message || "").trim().toLowerCase().replace(/\s+/g, " "),
    history: history || [],
    memory: (memory || []).map((m) => m.text),
    preferences: preferences || {},
  });
  return crypto.createHash("sha256").update(payload).digest("hex");
}

function getCached(key, now = Date.now()) {
  const hit = store.get(key);
  if (!hit) return null;
  if (now - hit.at > TTL_MS) {
    store.delete(key);
    return null;
  }
  // Refresh recency so hot entries survive eviction.
  store.delete(key);
  store.set(key, hit);
  return hit;
}

function setCached(key, value, now = Date.now()) {
  if (!value || !value.reply) return;
  if (value.actions && value.actions.length) return; // never cache tool actions
  store.delete(key);
  store.set(key, { reply: value.reply, provider: value.provider, at: now });
  while (store.size > MAX_ENTRIES) {
    store.delete(store.keys().next().value); // evict oldest
  }
}

function clearCache() {
  store.clear();
}

module.exports = { shouldCache, cacheKey, getCached, setCached, clearCache, TTL_MS, MAX_ENTRIES };
