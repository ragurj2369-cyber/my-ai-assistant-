
const providers = [
  {
    name: "Gemini",
    key: process.env.GEMINI_API_KEY,
    run: async (message, key) => {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + key,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{
              parts: [{ text: message }]
            }]
          })
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error("Gemini unavailable");
      return data.candidates[0].content.parts[0].text;
    }
  },

  {
    name: "Groq",
    key: process.env.GROQ_API_KEY,
    run: async (message, key) => {
      const response = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Authorization": "Bearer " + key,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: [{ role: "user", content: message }]
          })
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error("Groq unavailable");
      return data.choices[0].message.content;
    }
  },

  {
    name: "OpenRouter",
    key: process.env.OPENROUTER_API_KEY,
    run: async (message, key) => {
      const response = await fetch(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Authorization": "Bearer " + key,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: "openrouter/free",
            messages: [{ role: "user", content: message }]
          })
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error("OpenRouter unavailable");
      return data.choices[0].message.content;
    }
  }
];

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "POST only" });
  }

  const message = req.body?.message;

  if (!message) {
    return res.status(400).json({ error: "Message required" });
  }

  for (const provider of providers) {
    if (!provider.key) continue;

    try {
      const answer = await provider.run(
        message,
        provider.key
      );

      return res.status(200).json({
        answer,
        provider: provider.name
      });

    } catch (error) {
      continue;
    }
  }

  return res.status(503).json({
    error: "All free APIs unavailable. Please wait and try again."
  });
};
