// Jarvis /api/chat — fulfilled version.
// Concepts wired here: kill switch (25), identity/password (19),
// rate limit + input limits (20/22), router+skills (8/13),
// memory context (7/9/10), fallback brain (6/17), structured logs (26).
const { killSwitchOn, passwordOk, rateLimited, validateInput, cleanHistory, cleanMemory, cleanImage } = require("./_lib/guardrails");
const { memoryContext } = require("./_lib/memory");
const { routeSkill, systemPrompt } = require("./_lib/skills");
const { askBrain, askGeminiVision } = require("./_lib/providers");
const { shouldCache, cacheKey, getCached, setCached } = require("./_lib/cache");
const { logEvent } = require("./_lib/log");

module.exports = async (req, res) => {
  const requestId = Math.random().toString(36).slice(2, 10);
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (killSwitchOn()) {
    logEvent("kill_switch", { requestId });
    return res.status(503).json({ error: "Assistant is switched off (kill switch)." });
  }
  const appPassword = process.env.APP_PASSWORD || process.env.app_password;
  if (!appPassword) return res.status(500).json({ error: "APP_PASSWORD not set in Vercel env vars" });
  if (!passwordOk(req.headers["x-app-password"], appPassword)) {
    logEvent("bad_password", { requestId });
    return res.status(401).json({ error: "Wrong app password" });
  }
  const ip = String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
  if (rateLimited(ip)) return res.status(429).json({ error: "Too many messages, wait 1 minute" });

  const body = req.body || {};
  const inputError = validateInput(body);
  if (inputError) return res.status(400).json({ error: inputError });

  const message = body.message.trim();
  const history = cleanHistory(body.history);
  const memory = cleanMemory(body.memory);
  const preferences = (body.preferences && typeof body.preferences === "object") ? body.preferences : {};
  const cleanList = (v) => Array.isArray(v) ? v.filter(x => x && typeof x.text === "string").slice(0, 10).map(x => ({ text: x.text.slice(0, 300), amount: x.amount || "", when: x.when || "", done: !!x.done })) : [];
  const jobs = cleanList(body.jobs), reminders = cleanList(body.reminders);
  const expenses = cleanList(body.expenses), customers = Array.isArray(body.customers) ? body.customers.filter(x=>x&&typeof x.name==="string").slice(0,10).map(x=>({name:x.name.slice(0,80),area:String(x.area||"").slice(0,80),phone:String(x.phone||"").slice(0,15)})) : [];
  const image = cleanImage(body.image);
  if (image && image.error) return res.status(400).json({ error: image.error });
  const skill = routeSkill(message);
  const system = systemPrompt(skill, memoryContext(memory, preferences));
  const chat = [...history, { role: "user", content: message }];

  // Faster replies: identical repeat question (same context) returns the
  // cached answer instantly. Password + rate limit above still apply.
  const useCache = !image && shouldCache(message);
  const key = useCache ? cacheKey({ skill, message, history, memory, preferences }) : null;
  if (key) {
    const hit = getCached(key);
    if (hit) {
      logEvent("cache_hit", { requestId, skill, provider: hit.provider });
      return res.status(200).json({ reply: hit.reply, actions: [], skill, provider: hit.provider, cached: true });
    }
  }

  try {
    let out;
    if (image) {
      try { out = await askGeminiVision(system, message, image); }
      catch (e) {
        logEvent("vision_fail", { requestId, error: String(e.message || e).slice(0, 120) });
        return res.status(200).json({ reply: "Photo paaka mudiyala bro — Gemini vision key/model work aagala. Photo preview mattum dhaan ippo. Photo-la enna irukku nu sollunga, naan help panren.", actions: [], skill, provider: "none" });
      }
    } else {
      out = await askBrain(system, chat, { memory, jobs, reminders, expenses, customers, userMessage: message }, process.env, null, { agent: true });
    }
    const { reply, actions, provider } = out;
    const agentSteps = out.steps || [];
    if (key) setCached(key, { reply, provider, actions });
    logEvent("chat_ok", { requestId, skill, provider, replyChars: reply.length, actions: actions.length, agentSteps: agentSteps.length });
    return res.status(200).json({ reply, actions, skill, provider, agentSteps });
  } catch (err) {
    logEvent("chat_fail", { requestId, skill, error: String(err.message || err).slice(0, 160) });
    return res.status(503).json({ error: "AI providers unavailable, try again. Check Vercel env keys." });
  }
};
