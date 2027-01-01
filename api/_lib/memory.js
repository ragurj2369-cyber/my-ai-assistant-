// Concepts 7,9,10: long-term memory, state, user preferences.
//
// HONEST DESIGN (free Vercel, no signup):
// Vercel serverless has no permanent writable disk, so server-side file
// writes would disappear. Instead:
//  1. api/notes.txt  = business notes you edit in GitHub (permanent).
//  2. Phone localStorage = memories/preferences Jarvis saves while chatting
//     (permanent on that phone, sent with each request, exportable backup).
// Free upgrade path later: Vercel Postgres / Neon / Upstash free tier for
// true multi-device server memory — needs a free signup, so not done here.
const fs = require("fs");
const path = require("path");

function readNotes() {
  try {
    return fs.readFileSync(path.join(__dirname, "..", "notes.txt"), "utf8").slice(0, 4000);
  } catch {
    return "notes file not found";
  }
}

function recall(memory, query) {
  const q = String(query || "").toLowerCase();
  if (!q) return memory;
  const words = q.split(/\s+/).filter((w) => w.length > 2);
  const hits = memory.filter((m) => words.some((w) => m.text.toLowerCase().includes(w)));
  return hits.length ? hits : memory.slice(-10);
}

function memoryContext(memory, preferences) {
  const parts = [];
  if (memory && memory.length) {
    parts.push("Saved memories about the user/business:\n" + memory.map((m) => "- " + m.text).join("\n"));
  }
  if (preferences && Object.keys(preferences).length) {
    parts.push("User preferences:\n" + Object.entries(preferences).map(([k, v]) => `- ${k}: ${v}`).join("\n"));
  }
  return parts.join("\n\n");
}

module.exports = { readNotes, recall, memoryContext };
