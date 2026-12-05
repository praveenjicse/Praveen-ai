// api/chat.js - PRAVEEN AI Backend - OpenRouter

export default async function handler(req, res) {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const API_KEY = process.env.OPENROUTER_API_KEY;

  // Frontend connection check
  if (req.method === "GET") {
    return res.status(200).json({
      ready: Boolean(API_KEY),
      message: API_KEY
        ? "AI connected via OpenRouter"
        : "OPENROUTER_API_KEY is not configured in Vercel",
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!API_KEY) {
    return res.status(500).json({
      error: "OPENROUTER_API_KEY is not configured in Vercel.",
    });
  }

  try {
    const body = req.body || {};
    const { contents, systemInstruction } = body;

    if (!Array.isArray(contents) || contents.length === 0) {
      return res.status(400).json({ error: "No message received." });
    }

    // System instruction: string ya Gemini-style object
    let systemText =
      "You are PRAVEEN AI, created by Praveen Sahu. Be accurate, friendly and concise. Reply in the language requested by the user; otherwise match the user's language (Hindi, Hinglish or English).";

    if (typeof systemInstruction === "string" && systemInstruction.trim()) {
      systemText = systemInstruction;
    } else if (
      typeof systemInstruction?.parts?.[0]?.text === "string" &&
      systemInstruction.parts[0].text.trim()
    ) {
      systemText = systemInstruction.parts[0].text;
    } else if (
      typeof systemInstruction?.text === "string" &&
      systemInstruction.text.trim()
    ) {
      systemText = systemInstruction.text;
    }

    // Gemini contents format -> OpenRouter messages format
    const messages = [{ role: "system", content: systemText }];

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

      messages.push({ role, content: text });
    }

    if (messages.length === 1) {
      return res.status(400).json({ error: "No usable message received." });
    }

    // OpenRouter automatically selects an available free chat model
    const orRes = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${API_KEY}`,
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

    const data = await orRes.json().catch(() => ({}));

    if (!orRes.ok) {
      console.error("OpenRouter error:", data);

      return res.status(orRes.status >= 400 && orRes.status < 600 ? orRes.status : 502).json({
        error:
          data?.error?.message ||
          `OpenRouter request failed (${orRes.status})`,
      });
    }

    const content = data?.choices?.[0]?.message?.content;

    // Handle string or text-part response
    let reply = "";

    if (typeof content === "string") {
      reply = content;
    } else if (Array.isArray(content)) {
      reply = content
        .map((part) => (typeof part?.text === "string" ? part.text : ""))
        .join("");
    }

    if (!reply.trim()) {
      return res.status(502).json({
        error: "OpenRouter returned an empty response. Please try again.",
      });
    }

    return res.status(200).json({ reply });
  } catch (error) {
    console.error("PRAVEEN AI server error:", error);

    return res.status(500).json({
      error: "Server error. Please try again.",
    });
  }
}
