// Concepts 18,19,20,22,25: output validation, identity, guardrails,
// cost control, kill switch.
const crypto = require("crypto");

// Faster replies: tighter history/output caps = fewer tokens for the
// model to read and write, so answers come back sooner. 6 history items
// (3 exchanges) is enough context for follow-ups; 450 output tokens is
// still a full Tamil answer / quote list.
const LIMITS = {
  maxMessageChars: 2000,
  maxHistoryItems: 6,
  maxHistoryCharsEach: 1000,
  maxMemoryItems: 100,
  maxMemoryCharsEach: 500,
  maxReplyChars: 3000,
  maxOutputTokens: 450,
  ratePerMinute: 20,
};

function killSwitchOn(env = process.env) {
  return env.ASSISTANT_KILL_SWITCH === "1" || env.ASSISTANT_KILL_SWITCH === "true";
}

// Constant-time password check (Concept 19/20)
function passwordOk(given, expected) {
  if (!expected || !given) return false;
  const a = Buffer.from(String(given));
  const b = Buffer.from(String(expected));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// In-memory rate limit. Honest limit: on Vercel each serverless instance
// has its own memory, so this slows abuse but is not a hard global limit.
const buckets = new Map();
function rateLimited(ip, now = Date.now()) {
  const list = (buckets.get(ip) || []).filter((t) => now - t < 60000);
  list.push(now);
  buckets.set(ip, list);
  return list.length > LIMITS.ratePerMinute;
}

function validateInput(body) {
  if (!body || typeof body.message !== "string") return "message required";
  const msg = body.message.trim();
  if (!msg) return "message empty";
  if (msg.length > LIMITS.maxMessageChars) return "message too long";
  return null;
}

function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-LIMITS.maxHistoryItems)
    .map((m) => ({ role: m.role, content: m.content.slice(0, LIMITS.maxHistoryCharsEach) }));
}

function cleanMemory(memory) {
  if (!Array.isArray(memory)) return [];
  return memory
    .filter((m) => m && typeof m.text === "string" && m.text.trim())
    .slice(-LIMITS.maxMemoryItems)
    .map((m) => ({ id: String(m.id || ""), text: m.text.slice(0, LIMITS.maxMemoryCharsEach) }));
}

// Concept 18: output validation — reject empty, cap length, strip anything
// that looks like a leaked API key.
function validateOutput(text) {
  if (!text || typeof text !== "string" || !text.trim()) return null;
  let out = text
    .replace(/\b(sk|gsk|AIza)[A-Za-z0-9_\-]{10,}\b/g, "[hidden]")
    .trim();
  if (out.length > LIMITS.maxReplyChars) out = out.slice(0, LIMITS.maxReplyChars) + "…";
  return out || null;
}

// Photo vision input: base64 image from phone (frontend downscales first).
// Cap keeps Vercel body small; mime allowlist only.
const IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_B64 = 1500000; // ~1.1 MB binary
function cleanImage(image) {
  if (!image) return null;
  const mime = String(image.mime || "").toLowerCase();
  const data = String(image.data || "").replace(/^data:[^,]+,/, "");
  if (!IMAGE_MIMES.includes(mime)) return { error: "photo type sari illa (jpg/png/webp)" };
  if (!data || data.length > MAX_IMAGE_B64 || !/^[A-Za-z0-9+/=]+$/.test(data)) return { error: "photo romba perusu, chinna photo anuppunga" };
  return { mime, data };
}

module.exports = { LIMITS, killSwitchOn, passwordOk, rateLimited, validateInput, cleanHistory, cleanMemory, validateOutput, cleanImage, MAX_IMAGE_B64 };
