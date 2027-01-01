// Concepts 6,16,17: brain/model adapter, error handling, model fallback.
// Order: Groq -> Gemini -> OpenRouter -> ChatGPT (OpenAI) -> Claude
// (Anthropic) -> Copilot slot (Azure OpenAI). Existing free/fast chain
// stays first; new providers are optional and only run if their env
// key is set (or earlier providers fail). Keys only from env, never code.
// Copilot honest note: Microsoft 365 / consumer Copilot has no public
// API key to plug in here. The Copilot slot works only via Azure OpenAI
// (AZURE_OPENAI_API_KEY + AZURE_OPENAI_ENDPOINT + AZURE_OPENAI_DEPLOYMENT).
// Faster replies: short per-provider timeouts so a slow/hung provider
// falls through to the next one quickly instead of making the user wait.
// Groq is normally sub-second to ~2s, so 4s is generous; OpenRouter free
// models are slowest, so they get the longest (still capped) window.
const { TOOLS, executeTool } = require("./tools/index");
const { AGENT_PROMPT, runAgentLoop } = require("./agent");
const { LIMITS, validateOutput } = require("./guardrails");
const { logEvent } = require("./log");

const TIMEOUTS_MS = { groq: 4000, gemini: 5000, openrouter: 6000, openai: 8000, claude: 8000, azure: 8000 };

const COPILOT_NOTE = "Copilot-ku public consumer API illa bro — Microsoft Copilot subscription vechu direct connect panna mudiyaadhu. Azure OpenAI key + endpoint + deployment set panna, andha Copilot slot work aagum.";

function azureConfig(env = {}) {
  const key = env.AZURE_OPENAI_API_KEY || "";
  const endpoint = String(env.AZURE_OPENAI_ENDPOINT || "").replace(/\/+$/, "");
  const deployment = env.AZURE_OPENAI_DEPLOYMENT || env.AZURE_OPENAI_MODEL || "";
  const missing = [];
  if (!key) missing.push("AZURE_OPENAI_API_KEY");
  if (!endpoint) missing.push("AZURE_OPENAI_ENDPOINT");
  if (!deployment) missing.push("AZURE_OPENAI_DEPLOYMENT");
  return { key, endpoint, deployment, missing,
    apiVersion: env.AZURE_OPENAI_API_VERSION || "2024-10-21",
    configured: missing.length === 0 };
}

// Names only, never key values — safe to show/log.
function providerStatus(env = process.env) {
  const azure = azureConfig(env);
  return [
    { name: "groq", configured: !!env.GROQ_API_KEY, env: "GROQ_API_KEY" },
    { name: "gemini", configured: !!env.GEMINI_API_KEY, env: "GEMINI_API_KEY" },
    { name: "openrouter", configured: !!env.OPENROUTER_API_KEY, env: "OPENROUTER_API_KEY" },
    { name: "chatgpt", configured: !!env.OPENAI_API_KEY, env: "OPENAI_API_KEY" },
    { name: "claude", configured: !!env.ANTHROPIC_API_KEY, env: "ANTHROPIC_API_KEY" },
    { name: "copilot-azure", configured: azure.configured,
      env: "AZURE_OPENAI_API_KEY+AZURE_OPENAI_ENDPOINT+AZURE_OPENAI_DEPLOYMENT",
      missing: azure.missing, note: COPILOT_NOTE },
  ];
}

async function runOpenAIStyle(name, url, model, key, system, chat, ctx, toolset, opts = {}) {
  const tools = (toolset && toolset.tools) || TOOLS;
  const execTool = (toolset && toolset.execute) || executeTool;
  const callModel = async (messages, useTools) => {
    const res = await fetch(url, {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUTS_MS[name] || 5000),
      headers: { ...(opts.headers || { Authorization: "Bearer " + key }), "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, ...(useTools ? { tools: useTools } : {}), max_tokens: LIMITS.maxOutputTokens, temperature: 0.4 }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(name + " unavailable " + res.status);
    const msg = data.choices?.[0]?.message;
    if (!msg) throw new Error(name + " empty response");
    return msg;
  };
  // Agent loop: plan -> tool -> check -> continue. Personal assistant
  // gets 6 steps; share bot toolset keeps its shorter 3-step loop.
  const out = await runAgentLoop({
    callModel, execute: execTool, tools,
    system: opts.agent ? system + "\n\n" + AGENT_PROMPT : system,
    chat, ctx, userMessage: (ctx && ctx.userMessage) || "",
    maxSteps: opts.agent ? 6 : 3,
  });
  const reply = validateOutput(out.reply);
  if (!reply) throw new Error(name + " invalid output");
  return { reply, actions: out.actions, steps: out.steps, provider: name };
}

async function runGemini(key, model, system, chat) {
  // Gemini fallback: no tool calls, but memory/preferences are already
  // inside the system prompt, so recall still works.
  const contents = chat.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUTS_MS.gemini),
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { maxOutputTokens: LIMITS.maxOutputTokens, temperature: 0.4 },
      }),
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error("Gemini unavailable " + res.status);
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("");
  const reply = validateOutput(text);
  if (!reply) throw new Error("Gemini invalid output");
  return { reply, actions: [], provider: "gemini" };
}

// --- Claude (Anthropic Messages API) with same agent tool loop ---
function toClaudeTools(tools) {
  return (tools || []).map((t) => {
    const f = t.function || t;
    return { name: f.name, description: f.description || "",
      input_schema: f.parameters || f.input_schema || { type: "object", properties: {} } };
  });
}
function toClaudeMessages(messages) {
  let system = "";
  const out = [];
  for (const m of messages || []) {
    if (m.role === "system") { system += (system ? "\n" : "") + String(m.content || ""); continue; }
    if (m.role === "tool") {
      out.push({ role: "user", content: [{ type: "tool_result",
        tool_use_id: m.tool_call_id, content: String(m.content || "") }] });
      continue;
    }
    if (m.role === "assistant" && m.tool_calls?.length) {
      const blocks = [];
      if (m.content) blocks.push({ type: "text", text: String(m.content) });
      for (const c of m.tool_calls) {
        let input = {};
        try { input = JSON.parse(c.function.arguments || "{}"); } catch { /* {} */ }
        blocks.push({ type: "tool_use", id: c.id, name: c.function.name, input });
      }
      out.push({ role: "assistant", content: blocks });
      continue;
    }
    out.push({ role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || "") });
  }
  return { system, messages: out };
}

async function runClaude(key, model, system, chat, ctx, toolset, opts = {}) {
  const tools = (toolset && toolset.tools) || TOOLS;
  const execTool = (toolset && toolset.execute) || executeTool;
  const callModel = async (messages, useTools) => {
    const conv = toClaudeMessages(messages);
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUTS_MS.claude),
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01",
        "Content-Type": "application/json" },
      body: JSON.stringify({ model, max_tokens: LIMITS.maxOutputTokens,
        temperature: 0.4, system: conv.system || system,
        messages: conv.messages,
        ...(useTools ? { tools: toClaudeTools(useTools) } : {}) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error("claude unavailable " + res.status);
    const blocks = data.content || [];
    const text = blocks.filter((b) => b.type === "text").map((b) => b.text).join("");
    const toolCalls = blocks.filter((b) => b.type === "tool_use").map((b) => ({
      id: b.id, type: "function",
      function: { name: b.name, arguments: JSON.stringify(b.input || {}) },
    }));
    if (!text && !toolCalls.length) throw new Error("claude empty response");
    return { role: "assistant", content: text || null,
      ...(toolCalls.length ? { tool_calls: toolCalls } : {}) };
  };
  const out = await runAgentLoop({
    callModel, execute: execTool, tools,
    system: opts.agent ? system + "\n\n" + AGENT_PROMPT : system,
    chat, ctx, userMessage: (ctx && ctx.userMessage) || "",
    maxSteps: opts.agent ? 6 : 3,
  });
  const reply = validateOutput(out.reply);
  if (!reply) throw new Error("claude invalid output");
  return { reply, actions: out.actions, steps: out.steps, provider: "claude" };
}

// Router: best available first. Default free/fast chain first (cost),
// then ChatGPT, Claude, Copilot/Azure. If user names one ("Claude-la
// kelu", "ChatGPT use pannu", "Gemini", "Copilot") and it is configured,
// that one goes first; others remain fallback. AI_PROVIDER env can pin
// a preferred provider name the same way.
function preferredProvider(ctx, env) {
  const pin = String(env.AI_PROVIDER || "").toLowerCase();
  if (pin) return pin;
  const msg = String((ctx && ctx.userMessage) || "").toLowerCase();
  if (/\bclaude\b|கிளாட்/.test(msg)) return "claude";
  if (/chatgpt|openai|சாட்ஜிபிடி/.test(msg)) return "openai";
  if (/\bgemini\b|ஜெமினி/.test(msg)) return "gemini";
  if (/copilot|கோபைலட்/.test(msg)) return "azure";
  if (/\bgroq\b/.test(msg)) return "groq";
  return "";
}

async function askBrain(system, chat, ctx, env = process.env, toolset, opts = {}) {
  const named = [];
  const add = (name, fn) => named.push({ name, fn });
  // Default Groq model: 70B Versatile answers much faster than the 120B
  // model on Groq and still handles Tamil + tool calls well. Override
  // with GROQ_MODEL in Vercel env if a different model is wanted.
  if (env.GROQ_API_KEY) add("groq", () => runOpenAIStyle(
    "groq", "https://api.groq.com/openai/v1/chat/completions",
    env.GROQ_MODEL || "llama-3.3-70b-versatile", env.GROQ_API_KEY, system, chat, ctx, toolset, opts));
  if (env.GEMINI_API_KEY) add("gemini", () => runGemini(
    env.GEMINI_API_KEY, env.GEMINI_MODEL || "gemini-3.5-flash-lite", system, chat));
  if (env.OPENROUTER_API_KEY) add("openrouter", () => runOpenAIStyle(
    "openrouter", "https://openrouter.ai/api/v1/chat/completions",
    env.OPENROUTER_MODEL || "openrouter/free", env.OPENROUTER_API_KEY, system, chat, ctx, toolset, opts));
  // ChatGPT (OpenAI) — optional, paid key. OPENAI_MODEL override.
  if (env.OPENAI_API_KEY) add("openai", () => runOpenAIStyle(
    "openai", "https://api.openai.com/v1/chat/completions",
    env.OPENAI_MODEL || "gpt-4o-mini", env.OPENAI_API_KEY, system, chat, ctx, toolset, opts));
  // Claude (Anthropic) — optional, paid key. ANTHROPIC_MODEL override.
  if (env.ANTHROPIC_API_KEY) add("claude", () => runClaude(
    env.ANTHROPIC_API_KEY, env.ANTHROPIC_MODEL || "claude-haiku-4-5",
    system, chat, ctx, toolset, opts));
  // Copilot slot via Azure OpenAI — only if all three env vars present.
  const azure = azureConfig(env);
  if (azure.configured) add("azure", () => runOpenAIStyle(
    "azure",
    azure.endpoint + "/openai/deployments/" + encodeURIComponent(azure.deployment) +
      "/chat/completions?api-version=" + encodeURIComponent(azure.apiVersion),
    azure.deployment, azure.key, system, chat, ctx, toolset,
    { ...opts, headers: { "api-key": azure.key } }));

  // Router: named/pinned provider first (if configured), rest fallback.
  const pref = preferredProvider(ctx, env);
  const attempts = [...named].sort((a, b) =>
    (b.name === pref) - (a.name === pref)).map((x) => x.fn);

  if (!attempts.length) {
    const partialAzure = azure.missing.length < 3;
    throw new Error("no AI key set in Vercel env vars" +
      (partialAzure ? "; Azure/Copilot slot missing: " + azure.missing.join(", ") : "") +
      ((env.COPILOT_API_KEY || partialAzure) ? ". " + COPILOT_NOTE : ""));
  }
  let lastError;
  for (const attempt of attempts) {
    const started = Date.now();
    try {
      const out = await attempt();
      logEvent("provider_ok", { provider: out.provider, ms: Date.now() - started });
      return out;
    } catch (err) {
      lastError = err;
      logEvent("provider_fail", { error: String(err.message || err).slice(0, 120), ms: Date.now() - started });
    }
  }
  throw lastError || new Error("all providers failed");
}

// Photo vision via existing GEMINI_API_KEY (no new paid key). Gemini
// Flash models accept inline image parts. Honest failure if key/model
// cannot do vision — caller tells user plainly.
async function askGeminiVision(system, message, image, env = process.env) {
  if (!env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY not set");
  const model = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      signal: AbortSignal.timeout(20000),
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system + "\nUser sent a photo. Describe what you actually see: part/material/problem, size clues, next check. Never invent details not visible. Tamil/Tanglish, short." }] },
        contents: [{ role: "user", parts: [
          { inlineData: { mimeType: image.mime, data: image.data } },
          { text: message || "Indha photo-la enna irukku? Material/problem sollu." },
        ] }],
        generationConfig: { maxOutputTokens: LIMITS.maxOutputTokens, temperature: 0.3 },
      }),
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error("Gemini vision unavailable " + res.status);
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("");
  const reply = validateOutput(text);
  if (!reply) throw new Error("Gemini vision empty");
  return { reply, actions: [], provider: "gemini-vision" };
}

module.exports = { askBrain, runOpenAIStyle, runGemini, runClaude, askGeminiVision,
  TIMEOUTS_MS, COPILOT_NOTE, azureConfig, providerStatus, preferredProvider,
  toClaudeTools, toClaudeMessages };
