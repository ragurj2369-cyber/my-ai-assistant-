// Free-tools registry — owner screenshot 2027-01-01 "PAID VS FREE" list.
// Honest connect types, verified 2027-01-01 from vendor/public pages:
//   self-host : runs on our VPS (install script, guarded/optional)
//   api       : vendor API, needs owner's own key in server/.env
//   web-only  : no usable public API for the bot; owner opens the site
//               manually with his own account. Bot only keeps the link.
// Status NEVER claims "connected" without the key/install actually present.
// No secrets in code; env names only.
"use strict";
const fs = require("fs");
const path = require("path");

const FREE_TOOLS = [
  { id: "hypewave", name: "Hypewave", replaces: "Higgsfield",
    category: "video", streams: ["youtube", "picture"],
    use: "AI video/image/voice models oru idathula (Shorts clip, poster)",
    connect: "api", env: ["HYPEWAVE_API_KEY"], url: "https://hypewave.ai",
    note: "REST API + MCP irukku, aana Free plan-la credits 0 — generate panna top-up/paid credits venum. Free browser mini-tools account illama use pannalam." },
  { id: "open-design", name: "Open Design", replaces: "Claude Design",
    category: "design", streams: ["picture", "content", "freelancing"],
    use: "Poster/landing page design, namma own AI key-oda (BYOK)",
    connect: "self-host", env: ["OPEN_DESIGN_URL"],
    url: "https://github.com/nexu-io/open-design",
    note: "Open-source, local-first. VPS-la install panni OPEN_DESIGN_URL set panna dhaan ready; AI key nammodadhu dhaan use aagum." },
  { id: "nano-banana", name: "Nano Banana", replaces: "Midjourney",
    category: "image", streams: ["picture", "youtube"],
    use: "Gemini image model — poster/thumbnail image create + edit",
    connect: "api", env: ["GEMINI_API_KEY"],
    url: "https://ai.google.dev/gemini-api/docs/image-generation",
    note: "Separate account thevai illa; namma GEMINI_API_KEY irundha podhum (free tier limit irukkum)." },
  { id: "viralityai", name: "ViralityAI", replaces: "Perplexity",
    category: "research", streams: ["youtube", "content"],
    use: "Viral topic research + video score (post panna munnadi check)",
    connect: "web-only", env: [], url: "https://viralityai.net",
    note: "Free plan irukku, aana bot-ku verified public API illa — owner website-la manual-a account vechu paakanum." },
  { id: "hedra", name: "Hedra", replaces: "HeyGen",
    category: "video", streams: ["youtube"],
    use: "Photo pesura maadhiri talking-avatar video",
    connect: "api", env: ["HEDRA_API_KEY"], url: "https://www.hedra.com",
    note: "API key account-la irundhu edukanum; free credits mudinja paid aagalam, owner approve panna dhaan." },
  { id: "cline", name: "Cline", replaces: "Cursor",
    category: "code", streams: ["freelancing"],
    use: "Code ezhudha/fix panna AI coding agent (open-source)",
    connect: "self-host", env: [], bin: "cline",
    url: "https://github.com/cline/cline",
    note: "VPS-la CLI install + namma AI key (BYOK). Install aagala-na needs-install nu dhaan kaattum." },
  { id: "minimax", name: "MiniMax", replaces: "ElevenLabs",
    category: "voice", streams: ["youtube", "book", "content"],
    use: "Voiceover / speech (Tamil voice quality check pannanum)",
    connect: "api", env: ["MINIMAX_API_KEY"],
    url: "https://platform.minimax.io",
    note: "API key venum; Tamil voice sariya varudha-nu first sample ketu dhaan use pannanum." },
  { id: "opencode", name: "Open Code", replaces: "Claude Code",
    category: "code", streams: ["freelancing"],
    use: "Terminal-la code velai seiyura open-source coding agent",
    connect: "self-host", env: [], bin: "opencode",
    url: "https://opencode.ai",
    note: "VPS-la install (install.sh optional) + namma AI key. Bot code velakku idhu dhaan main free tool." },
  { id: "vista", name: "Vista (VistaCreate)", replaces: "Canva",
    category: "design", streams: ["picture", "freelancing"],
    use: "Template poster/flyer/visiting-card design",
    connect: "web-only", env: [], url: "https://create.vista.com",
    note: "Free Starter plan irukku, public API illa — owner website/app-la manual-a design pannanum." },
  { id: "obsidian", name: "Obsidian", replaces: "Notion",
    category: "notes", streams: ["book", "content", "freelancing"],
    use: "Notes/idea vault — plain Markdown files, bot-um padikkalam",
    connect: "self-host", env: ["OBSIDIAN_VAULT_DIR"],
    url: "https://obsidian.md",
    note: "Vault = oru folder dhaan. Install script server/data/obsidian-vault create pannum; phone Obsidian app-oda sync owner setup." },
  { id: "google-meet-transcription", name: "Google Meet Transcription",
    replaces: "Otter.ai Pro", category: "transcription",
    streams: ["content", "freelancing"],
    use: "Meeting pesinadha text-a maathum",
    connect: "web-only", env: [], url: "https://meet.google.com",
    note: "Google Workspace feature; bot API illa. Meeting-la owner on panni transcript download pannanum." },
  { id: "languagetool", name: "LanguageTool", replaces: "Grammarly Pro",
    category: "grammar", streams: ["book", "content", "freelancing"],
    use: "English grammar/spelling check (book, proposal, listing text)",
    connect: "api", env: [], optionalEnv: ["LANGUAGETOOL_USERNAME", "LANGUAGETOOL_API_KEY", "LANGUAGETOOL_URL"],
    url: "https://languagetool.org",
    note: "Public API key illama work aagum (rate limit irukkum). CLI: node server/cli.js grammar \"text\". Tamil grammar-ku idhu illa, English-ku dhaan." },
  { id: "ideogram", name: "Ideogram", replaces: "Adobe Firefly Premium",
    category: "image", streams: ["picture", "youtube"],
    use: "Text-oda poster/logo image (letters clear-a varum)",
    connect: "api", env: ["IDEOGRAM_API_KEY"],
    url: "https://developer.ideogram.ai",
    note: "Developer API key venum; free credits limit irukkum." },
  { id: "n8n", name: "n8n", replaces: "Zapier",
    category: "automation", streams: ["freelancing", "book", "youtube", "content", "picture"],
    use: "Automation workflow (form -> message -> sheet maadhiri connect)",
    connect: "self-host", env: ["N8N_URL"], bin: "n8n",
    url: "https://n8n.io",
    note: "VPS-la self-host (install.sh optional, INSTALL_N8N=1). N8N_URL set panna ready; veliya open panna Caddy + login venum." },
];

function binOnPath(bin, env = process.env) {
  if (!bin) return false;
  return String(env.PATH || "").split(path.delimiter)
    .some(d => { try { fs.accessSync(path.join(d, bin), fs.constants.X_OK); return true; }
                 catch { return false; } });
}

// state: ready | needs-key | needs-install | web-only
function toolState(tool, env = {}, opts = {}) {
  if (tool.connect === "web-only") return "web-only";
  if (tool.id === "languagetool") return "ready"; // public API, no key needed
  if (tool.id === "obsidian") {
    const dir = env.OBSIDIAN_VAULT_DIR ||
      (opts.dataRoot ? path.join(opts.dataRoot, "obsidian-vault") : "");
    return dir && (opts.exists || fs.existsSync)(dir) ? "ready" : "needs-install";
  }
  if (tool.connect === "api")
    return tool.env.every(k => env[k]) ? "ready" : "needs-key";
  // self-host
  if (tool.env.length && tool.env.every(k => env[k])) return "ready";
  if (tool.bin && (opts.binCheck || binOnPath)(tool.bin, env)) return "ready";
  return "needs-install";
}

function toolStatus(env = {}, opts = {}) {
  const tools = FREE_TOOLS.map(t => ({
    id: t.id, name: t.name, replaces: t.replaces, category: t.category,
    streams: t.streams, use: t.use, connect: t.connect, url: t.url,
    envNeeded: t.env, state: toolState(t, env, opts), note: t.note,
  }));
  const count = s => tools.filter(t => t.state === s).length;
  return { tools, summary: {
    total: tools.length, ready: count("ready"),
    needsKey: count("needs-key"), needsInstall: count("needs-install"),
    webOnly: count("web-only") },
    note: "ready = key/install ippo irukku. needs-key/needs-install/web-only = innum connect aagala, fake claim illa." };
}

const toolsForStream = stream =>
  FREE_TOOLS.filter(t => t.streams.includes(stream)).map(t => t.id);

// LanguageTool public API (works without key; premium/self-host via env).
// POST {base}/v2/check  body: text, language (+ username/apiKey if set)
async function languageToolCheck(text, opts = {}) {
  const env = opts.env || {};
  const base = (env.LANGUAGETOOL_URL || "https://api.languagetool.org")
    .replace(/\/$/, "");
  const body = new URLSearchParams({
    text: String(text || ""), language: opts.language || "en-US" });
  if (env.LANGUAGETOOL_USERNAME && env.LANGUAGETOOL_API_KEY) {
    body.set("username", env.LANGUAGETOOL_USERNAME);
    body.set("apiKey", env.LANGUAGETOOL_API_KEY);
  }
  const fetchImpl = opts.fetchImpl || fetch;
  const res = await fetchImpl(base + "/v2/check", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString() });
  if (!res.ok) throw new Error("LanguageTool HTTP " + res.status);
  const data = await res.json();
  return { language: data.language && data.language.code,
    matches: (data.matches || []).map(m => ({
      message: m.message, offset: m.offset, length: m.length,
      bad: String(text).slice(m.offset, m.offset + m.length),
      suggestions: (m.replacements || []).slice(0, 3).map(r => r.value) })) };
}

module.exports = { FREE_TOOLS, toolState, toolStatus, toolsForStream,
  languageToolCheck, binOnPath };
