// api/chat.js - PRAVEEN AI
// Gemini first, OpenRouter fallback

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
  const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

  if (req.method === "GET") {
    return res.status(200).json({
      ready: Boolean(GEMINI_API_KEY || OPENROUTER_API_KEY),
      geminiReady: Boolean(GEMINI_API_KEY),
      openRouterReady: Boolean(OPENROUTER_API_KEY),
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!GEMINI_API_KEY && !OPENROUTER_API_KEY) {
    return res.status(500).json({
      error: "Set GEMINI_API_KEY or OPENROUTER_API_KEY in Vercel Environment Variables.",
    });
  }

  try {
    const body = req.body || {};
    const { contents, systemInstruction } = body;

    if (!Array.isArray(contents) || contents.length === 0) {
      return res.status(400).json({ error: "No message received." });
    }

    let systemText =
      "You are PRAVEEN AI. Be accurate, friendly and concise. Reply in the user's language, such as Hindi, Hinglish or English.";

    if (typeof systemInstruction === "string" && systemInstruction.trim()) {
      systemText = systemInstruction;
    } else if (typeof systemInstruction?.parts?.[0]?.text === "string") {
      systemText = systemInstruction.parts[0].text;
    } else if (typeof systemInstruction?.text === "string") {
      systemText = systemInstruction.text;
    }

    // Convert incoming Gemini-style contents to text messages
    const chatMessages = [];

    for (const item of contents) {
      let text = "";

      if (Array.isArray(item?.parts)) {
        text = item.parts
          .map((part) => (typeof part?.text === "string" ? part.text : ""))
          .join("");
      } else if (typeof item?.content === "string") {
        text = item.content;
      }

      if (!text.trim()) continue;

      const role =
        item?.role === "model" || item?.role === "assistant"
          ? "assistant"
          : "user";

      chatMessages.push({ role, content: text });
    }

    if (chatMessages.length === 0) {
      return res.status(400).json({ error: "No usable message received." });
    }

    let lastError = "";

    // 1) Try Gemini first
    if (GEMINI_API_KEY) {
      try {
        const geminiContents = chatMessages.map((message) => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.content }],
        }));

        const geminiRes = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": GEMINI_API_KEY,
            },
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: systemText }],
              },
              contents: geminiContents,
              generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 2048,
              },
            }),
          }
        );

        const geminiData = await geminiRes.json().catch(() => ({}));

        if (geminiRes.ok) {
          const reply = geminiData?.candidates?.[0]?.content?.parts
            ?.map((part) => (typeof part?.text === "string" ? part.text : ""))
            .join("");

          if (reply && reply.trim()) {
            return res.status(200).json({
              reply,
              provider: "gemini",
            });
          }

          lastError = "Gemini returned an empty response.";
        } else {
          lastError =
            geminiData?.error?.message ||
            `Gemini request failed (${geminiRes.status})`;
        }

        console.error("Gemini failed; trying OpenRouter:", lastError);
      } catch (error) {
        lastError = error?.message || "Gemini request failed.";
        console.error("Gemini request error; trying OpenRouter:", lastError);
      }
    }

    // 2) OpenRouter fallback
    if (OPENROUTER_API_KEY) {
      const messages = [
        { role: "system", content: systemText },
        ...chatMessages,
      ];

      try {
        const openRouterRes = await fetch(
          "https://openrouter.ai/api/v1/chat/completions",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${OPENROUTER_API_KEY}`,
              "Content-Type": "application/json",
              "HTTP-Referer": "https://praveen-ai.vercel.app",
              "X-Title": "PRAVEEN AI",
            },
            body: JSON.stringify({
              model: "openrouter/free",
              messages,
              temperature: 0.7,
              max_tokens: 2048,
            }),
          }
        );

        const openRouterData = await openRouterRes.json().catch(() => ({}));

        if (openRouterRes.ok) {
          const reply = openRouterData?.choices?.[0]?.message?.content;

          if (typeof reply === "string" && reply.trim()) {
            return res.status(200).json({
              reply,
              provider: "openrouter",
            });
          }

          lastError = "OpenRouter returned an empty response.";
        } else {
          lastError =
            openRouterData?.error?.message ||
            `OpenRouter request failed (${openRouterRes.status})`;
        }
      } catch (error) {
        lastError = error?.message || "OpenRouter request failed.";
      }
    }

    return res.status(502).json({
      error: lastError || "Gemini and OpenRouter could not generate a response.",
    });
  } catch (error) {
    console.error("PRAVEEN AI server error:", error);

    return res.status(500).json({
      error: "Server error. Please try again.",
    });
  }
}
