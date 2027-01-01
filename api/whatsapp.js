// WhatsApp Business Platform (Cloud API) webhook.
// GET  = Meta verification handshake (WHATSAPP_VERIFY_TOKEN)
// POST = incoming customer message -> AI reply -> send back via Graph API.
// Needs env: WHATSAPP_VERIFY_TOKEN, WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID
// plus one AI key (GROQ_API_KEY / GEMINI_API_KEY / OPENROUTER_API_KEY).
const { askBrain } = require("./_lib/providers");
const { systemPrompt } = require("./_lib/skills");

module.exports = async (req, res) => {
  if (req.method === "GET") {
    const mode = req.query["hub.mode"], token = req.query["hub.verify_token"], challenge = req.query["hub.challenge"];
    if (mode === "subscribe" && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
      return res.status(200).send(challenge);
    }
    return res.status(403).send("verify token mismatch");
  }
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  // Always 200 fast so Meta does not retry; work after reading payload.
  try {
    const entry = req.body?.entry?.[0]?.changes?.[0]?.value;
    const msg = entry?.messages?.[0];
    if (!msg || msg.type !== "text") return res.status(200).json({ ok: true, skipped: true });
    const from = msg.from, text = msg.text.body || "";
    const system = systemPrompt("customer", "Reply directly to the customer on WhatsApp. Short, polite Tanglish/Tamil. Ask what the issue is and for photos if not given. Visiting charge ₹100, arrival 45 min–1 hour, Thoraipakkam area.");
    const { reply } = await askBrain(system, [{ role: "user", content: text }], { memory: [] });
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const token = process.env.WHATSAPP_TOKEN;
    if (!phoneId || !token) return res.status(200).json({ ok: false, error: "WhatsApp env not set" });
    const r = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: from, type: "text", text: { body: reply } }),
    });
    return res.status(200).json({ ok: r.ok });
  } catch (e) {
    return res.status(200).json({ ok: false, error: String(e.message || e) });
  }
};
