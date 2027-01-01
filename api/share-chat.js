// Share Market Bot /api/share-chat — learning only, same keys/password as main app.
const { killSwitchOn, passwordOk, rateLimited, validateInput, cleanHistory } = require("./_lib/guardrails");
const { askBrain } = require("./_lib/providers");
const { SHARE_PROMPT, SHARE_TOOLS, executeShareTool, isRecommendationAsk, REFUSAL } = require("./_lib/share");
const { logEvent } = require("./_lib/log");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (killSwitchOn()) return res.status(503).json({ error: "Assistant is switched off (kill switch)." });
  const appPassword = process.env.APP_PASSWORD || process.env.app_password;
  if (!appPassword) return res.status(500).json({ error: "APP_PASSWORD not set in Vercel env vars" });
  if (!passwordOk(req.headers["x-app-password"], appPassword)) return res.status(401).json({ error: "Wrong app password" });
  const ip = String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
  if (rateLimited(ip)) return res.status(429).json({ error: "Too many messages, wait 1 minute" });
  const body = req.body || {};
  const inputError = validateInput(body);
  if (inputError) return res.status(400).json({ error: inputError });
  const message = body.message.trim();
  if (isRecommendationAsk(message)) return res.status(200).json({ reply: REFUSAL, actions: [], skill: "share-learning" });
  const watchlist = Array.isArray(body.watchlist) ? body.watchlist.slice(0, 20).map(x => String(x).slice(0, 60)) : [];
  const system = SHARE_PROMPT + (watchlist.length ? "\nUser watchlist (learning list): " + watchlist.join(", ") : "");
  const chat = [...cleanHistory(body.history), { role: "user", content: message }];
  try {
    const { reply, actions, provider } = await askBrain(system, chat, {}, process.env,
      { tools: SHARE_TOOLS, execute: (n, a) => executeShareTool(n, a) });
    logEvent("share_chat_ok", { provider, replyChars: reply.length });
    return res.status(200).json({ reply, actions, skill: "share-learning", provider });
  } catch (err) {
    logEvent("share_chat_fail", { error: String(err.message || err).slice(0, 160) });
    return res.status(503).json({ error: "AI providers unavailable, try again. Check Vercel env keys." });
  }
};
