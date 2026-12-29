const SYSTEM_PROMPT = `You are Jarvis, a friendly personal assistant.
The user speaks Tamil, Tanglish (Tamil in English letters), or English.
Reply in the same language and script the user uses.
Short words like "ama", "mm", "seri", "illa" are Tamil, not Spanish.
For short or unclear messages, continue in the language of the previous messages.
Never switch to another language unless the user asks.
Keep the tone friendly, not flirty.`;

// OpenAI style APIs (Groq, OpenRouter)
async function runOpenAIStyle(name, url, model, key, chat) {
  const response = await fetch(url, {
    method: "POST",
    signal: AbortSignal.timeout(6000),
    headers: {
      "Authorization": "Bearer " + key,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...chat]
    })
  });

  const data = await response.json();

  if (!response.ok) throw new Error(name + " unavailable " + response.status);

  return data.choices?.[0]?.message?.content || "No response";
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "POST method required" });
  }

  const message = req.body?.message?.trim();

  if (!message) {
    return res.status(400).json({ error: "Please enter a message" });
  }

  // Previous messages from the frontend (last 10 only)
  const history = (Array.isArray(req.body?.history) ? req.body.history : [])
    .filter(m =>
      m &&
      (m.role === "user" || m.role === "assistant") &&
      typeof m.content === "string" &&
      m.content.trim()
    )
    .slice(-10)
    .map(m => ({ role: m.role, content: m.content }));

  const chat = [...history, { role: "user", content: message }];

  const providers = [
    {
      name: "Groq",
      key: process.env.GROQ_API_KEY,
      run: (key) => runOpenAIStyle(
        "Groq",
        "https://api.groq.com/openai/v1/chat/completions",
        process.env.GROQ_MODEL || "openai/gpt-oss-120b",
        key,
        chat
      )
    },
    {
      name: "Gemini",
      key: process.env.GEMINI_API_KEY,
      run: async (key) => {
        const response = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + key,
          {
            method: "POST",
            signal: AbortSignal.timeout(6000),
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
              contents: chat.map(m => ({
                role: m.role === "assistant" ? "model" : "user",
                parts: [{ text: m.content }]
              }))
            })
          }
        );

        const data = await response.json();

        if (!response.ok) throw new Error("Gemini unavailable " + response.status);

        return data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "No response";
      }
    },
    {
      name: "OpenRouter",
      key: process.env.OPENROUTER_API_KEY,
      run: (key) => runOpenAIStyle(
        "OpenRouter",
        "https://openrouter.ai/api/v1/chat/completions",
        "openrouter/free",
        key,
        chat
      )
    }
  ];

  let configured = 0;

  for (const provider of providers) {
    if (!provider.key) continue;

    configured++;
    const start = Date.now();

    try {
      const answer = await provider.run(provider.key);
      console.log(provider.name, Date.now() - start, "ms");
      return res.status(200).json({ answer, provider: provider.name });
    } catch (error) {
      console.log(provider.name, "failed", Date.now() - start, "ms", error.message);
    }
  }

  if (configured === 0) {
    return res.status(500).json({
      error: "No API keys configured. Add API keys in Vercel."
    });
  }

  return res.status(503).json({
    error: "All AI providers are unavailable or rate-limited. Please wait and try again."
  });
};