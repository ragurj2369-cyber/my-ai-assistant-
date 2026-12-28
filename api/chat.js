JavaScript

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "POST method required"
    });
  }

  const message = req.body?.message?.trim();

  if (!message) {
    return res.status(400).json({
      error: "Please enter a message"
    });
  }

  const providers = [
    {
      name: "Gemini",
      key: process.env.GEMINI_API_KEY,
      run: async (message, key) => {
        const response = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + key,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              contents: [{
                parts: [{ text: message }]
              }]
            })
          }
        );

        const data = await response.json();

        if (!response.ok) throw new Error("Gemini unavailable");

        return data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("\n") || "No response";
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
              model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
              messages: [
                {
                  role: "system",
                  content: "You are Jarvis, a helpful personal AI assistant. Reply in the user's language."
                },
                {
                  role: "user",
                  content: message
                }
              ]
            })
          }
        );

        const data = await response.json();

        if (!response.ok) throw new Error("Groq unavailable");

        return data.choices?.[0]?.message?.content || "No response";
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
              messages: [
                {
                  role: "system",
                  content: "You are Jarvis, a helpful personal AI assistant. Reply in the user's language."
                },
                {
                  role: "user",
                  content: message
                }
              ]
            })
          }
        );

        const data = await response.json();

        if (!response.ok) throw new Error("OpenRouter unavailable");

        return data.choices?.[0]?.message?.content || "No response";
      }
    }
  ];

  let configured = 0;

  for (const provider of providers) {
    if (!provider.key) continue;

    configured++;

    try {
      const answer = await provider.run(message, provider.key);

      return res.status(200).json({
        answer,
        provider: provider.name
      });

    } catch (error) {
      console.log(provider.name + " failed. Trying next provider.");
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
