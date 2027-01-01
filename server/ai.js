// Four-apps worker brain. Reuses the existing provider router
// (Groq/Gemini/OpenRouter/ChatGPT/Claude/Copilot-Azure) from api/_lib.
// The stream's named provider is tried first; others are fallback.
// No tools here: server workers must not send/publish/pay by themselves —
// they produce drafts, then the approval gate decides.
"use strict";
const { askBrain, providerStatus } = require("../api/_lib/providers");

const GUIDE = `You are one of four worker apps (Claude, ChatGPT, Gemini, Copilot)
doing income work for Taj Electrical and Plumbing and CCTV Services,
Thoraipakkam, Chennai. Muse/Jarvis guides and approves; you only draft.
Rules: original work only, never copy/re-upload others' content; no income
guarantee or fake claims/reviews; amounts in digits ₹; Tamil/Tanglish when
the audience is Tamil; never invent a sale, order, upload or payment.
Output the draft itself, ready to review. Keep it under ~350 words per call;
long work is built section by section across calls.`;

const NAMED = { claude: "Claude", chatgpt: "ChatGPT", gemini: "Gemini",
  copilot: "Copilot", groq: "Groq" };

async function draft({ stream, provider, task, env = process.env, ask = askBrain }) {
  const name = NAMED[provider] || "Claude";
  const out = await ask(
    GUIDE + `\nStream: ${stream}. Assigned app: ${name}.`,
    [{ role: "user", content: task }],
    // Router reads the named provider from userMessage; AI_PROVIDER env
    // pin (if owner set one) still wins inside providers.js.
    { userMessage: `${name} — ${task}` },
    env,
    { tools: [], execute: async () => ({ result: "no tools on server worker" }) },
    {}
  );
  if (!out || !out.reply) throw new Error("empty draft from " + name);
  return { text: out.reply, providerUsed: out.provider || provider };
}

module.exports = { draft, GUIDE, providerStatus };
