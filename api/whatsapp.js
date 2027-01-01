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
    const system = systemPrompt("whatsapp_auto", "Customer enquiry on WhatsApp. Type message reply only, no voice. First ask what work/issue and photo upload pannunga, paathutu rate solren. After photo/issue clear, quote price in digits with small discount room, material separate if so. Visiting ₹100, arrival 45 min-1 hour, Cash/UPI. If customer agrees to price/work, confirm area/time and end reply with exact marker [WORK_READY] on its own last line.");
    const { reply } = await askBrain(system, [{ role: "user", content: text }], { memory: [] });
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const token = process.env.WHATSAPP_TOKEN;
    if (!phoneId || !token) return res.status(200).json({ ok: false, error: "WhatsApp env not set" });
    const workReady = reply.includes("[WORK_READY]");
    const cleanReply = reply.replace("[WORK_READY]", "").trim();
    const send = (to, body) => fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body } }),
    });
    const r = await send(from, cleanReply);
    if (workReady) {
      const owner = process.env.OWNER_WHATSAPP || "917200257369";
      await send(owner, `Boss, work ready. Neenga ponga. Customer: ${from}. Customer sonnadhu: ${text}. Reply: ${cleanReply}`);
    }
    return res.status(200).json({ ok: r.ok, workReady });
  } catch (e) {
    return res.status(200).json({ ok: false, error: String(e.message || e) });
  }
};
