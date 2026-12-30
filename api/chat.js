const fs = require("fs");
const path = require("path");

const SYSTEM_PROMPT = `You are Jarvis, a friendly personal assistant.
The user speaks Tamil, Tanglish (Tamil in English letters), or English.
Reply in the same language and script the user uses.
Short words like "ama", "mm", "seri", "illa" are Tamil, not Spanish.
For short or unclear messages, continue in the language of the previous messages.
Never switch to another language unless the user asks.
Keep the tone friendly, not flirty.
You have a tool called read_notes. Use it when the user asks about their notes.`;

// Tool: read the notes file (read only)
function readNotes() {
  try {
    return fs.readFileSync(path.join(__dirname, "notes.txt"), "utf8").slice(0, 4000);
  } catch {
    return "notes file not found";
  }
}

const TOOLS = [{
  type: "function",
  function: {
    name: "read_notes",
    description: "Read the user's saved notes file.",
    parameters: { type: "object", properties: {} }
  }
}];

// OpenAI style APIs (Groq, OpenRouter), with a tool loop of max 3 steps
async function runOpenAIStyle(name, url, model, key, chat) {
  const messages = [{ role: "system", content: SYSTEM_PROMPT }, ...chat];

  for (let step = 0; step < 3; step++) {
    const response = await fetch(url, {
      method: "POST",
      signal: AbortSignal.timeout(6000),
      headers: {
        "Authorization": "Bearer " + key,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ model, messages, tools: TOOLS })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(name + " unavailable " + response.status);

    const msg = data.choices?.[0]?.message;
    if (!msg) throw new Error(name + " empty response");

    if (!msg.tool_calls?.length) {
      if (!msg.content) throw new Error(name + " empty answer");
      return msg.content;
    }

    messages.push(msg);
    for (const call of msg.tool_calls) {
      const result = call.function.name === "read_notes" ? readNotes() : "unknown tool";
      messages.push({ role: "tool", tool_call_id: call.id, content: result });
    }
  }

  throw new Error(name + " too many steps");
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "POST method required" });
  }

  // Password check
  const password = process.env.APP_PASSWORD;
  if (!password || req.headers["x-app-password"] !== password) {
    return res.status(401).json({ error: "Wrong password" });
  }

  const raw = req.body?.message;
  const message = typeof raw === "string" ? raw.trim() : "";

  if (!message || message.length > 2000) {
    return res.status(400).json({ error: "Message must be 1-2000 characters" });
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
    .map(m => ({ role: m.role, content: m.content.slice(0, 2000) }));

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
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
          {
            method: "POST",
            signal: AbortSignal.timeout(6000),
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": key
            },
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

        const text = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("");
        if (!text) throw new Error("Gemini empty answer");
        return text;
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