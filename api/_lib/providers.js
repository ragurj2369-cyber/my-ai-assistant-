// Concepts 6,16,17: brain/model adapter, error handling, model fallback.
// Order: Groq -> Gemini -> OpenRouter. Keys only from env vars, never code.
const { TOOLS, executeTool } = require("./tools");
const { LIMITS, validateOutput } = require("./guardrails");
const { logEvent } = require("./log");

const TIMEOUT_MS = 8000;

async function runOpenAIStyle(name, url, model, key, system, chat, ctx) {
  const messages = [{ role: "system", content: system }, ...chat];
  const actions = [];
  for (let step = 0; step < 3; step++) {
    const res = await fetch(url, {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, tools: TOOLS, max_tokens: LIMITS.maxOutputTokens, temperature: 0.6 }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(name + " unavailable " + res.status);
    const msg = data.choices?.[0]?.message;
    if (!msg) throw new Error(name + " empty response");
    if (!msg.tool_calls?.length) {
      const reply = validateOutput(msg.content);
      if (!reply) throw new Error(name + " invalid output");
      return { reply, actions, provider: name };
    }
    messages.push(msg);
    for (const call of msg.tool_calls) {
      let args = {};
      try { args = JSON.parse(call.function.arguments || "{}"); } catch { /* keep {} */ }
      const { result, action } = executeTool(call.function.name, args, ctx);
      if (action) actions.push(action);
      messages.push({ role: "tool", tool_call_id: call.id, content: String(result).slice(0, 4000) });
    }
  }
  throw new Error(name + " tool loop too long");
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
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { maxOutputTokens: LIMITS.maxOutputTokens, temperature: 0.6 },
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

async function askBrain(system, chat, ctx, env = process.env) {
  const attempts = [];
  if (env.GROQ_API_KEY) attempts.push(() => runOpenAIStyle(
    "groq", "https://api.groq.com/openai/v1/chat/completions",
    env.GROQ_MODEL || "openai/gpt-oss-120b", env.GROQ_API_KEY, system, chat, ctx));
  if (env.GEMINI_API_KEY) attempts.push(() => runGemini(
    env.GEMINI_API_KEY, env.GEMINI_MODEL || "gemini-3.5-flash-lite", system, chat));
  if (env.OPENROUTER_API_KEY) attempts.push(() => runOpenAIStyle(
    "openrouter", "https://openrouter.ai/api/v1/chat/completions",
    env.OPENROUTER_MODEL || "openrouter/free", env.OPENROUTER_API_KEY, system, chat, ctx));

  if (!attempts.length) throw new Error("no AI key set in Vercel env vars");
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

module.exports = { askBrain, runOpenAIStyle, runGemini };
