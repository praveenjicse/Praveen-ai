// api/chat.js - PRAVEEN AI Backend - OpenRouter Version

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const API_KEY = process.env.OPENROUTER_API_KEY;

  // Frontend check: AI connected hai ya nahi
  if (req.method === "GET") {
    return res.status(200).json({
      ready: Boolean(API_KEY),
      message: API_KEY
        ? "AI connected via OpenRouter"
        : "Add OPENROUTER_API_KEY in Vercel",
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!API_KEY) {
    return res.status(500).json({
      error: "OPENROUTER_API_KEY not configured in Vercel.",
    });
  }

  try {
    const body = req.body || {};
    const { contents, systemInstruction } = body;

    if (!Array.isArray(contents) || contents.length === 0) {
      return res.status(400).json({ error: "No message received." });
    }

    let systemText =
      "You are PRAVEEN AI, created by Praveen Sahu. Be accurate, friendly and concise. Reply in the language requested by the user; otherwise match the user's language (Hindi, Hinglish or English).";

    if (typeof systemInstruction === "string" && systemInstruction.trim()) {
      systemText = systemInstruction;
    } else if (
      systemInstruction?.parts?.[0]?.text &&
      typeof systemInstruction.parts[0].text === "string"
    ) {
      systemText = systemInstruction.parts[0].text;
    } else if (
      typeof systemInstruction?.text === "string" &&
      systemInstruction.text.trim()
    ) {
      systemText = systemInstruction.text;
    }

    const messages = [{ role: "system", content: systemText }];

    for (const item of contents) {
      const text =
        item?.parts
          ?.map((part) => (typeof part?.text === "string" ? part.text : ""))
          .join("") ||
        (typeof item?.content === "string" ? item.content : "");

      if (!text.trim()) continue;

      let role = "user";

      if (item?.role === "model" || item?.role === "assistant") {
        role = "assistant";
      } else if (item?.role === "user") {
        role = "user";
      }

      messages.push({ role, content: text });
    }

    if (messages.length === 1) {
      return res.status(400).json({ error: "No usable message received." });
    }

    const MODELS = [
      "meta-llama/llama-3.1-8b-instruct:free",
      "google/gemma-3-4b-it:free",
      "deepseek/deepseek-chat-v3.1:free",
      "qwen/qwen-3-235b-a22b:free",
    ];

    let lastError = "";

    for (const model of MODELS) {
      try {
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
              model,
              messages,
              temperature: 0.7,
              max_tokens: 2048,
            }),
          }
        );

        const data = await orRes.json().catch(() => ({}));

        if (orRes.ok) {
          const reply = data?.choices?.[0]?.message?.content;

          if (typeof reply === "string" && reply.trim()) {
            return res.status(200).json({ reply });
          }
        }

        lastError =
          data?.error?.message || `Model ${model} failed (${orRes.status})`;

        console.error(`OpenRouter model failed: ${model}`, lastError);

        if (orRes.status === 401) break;
      } catch (error) {
        lastError = error?.message || "OpenRouter request failed";
        console.error(`Request failed for model: ${model}`, lastError);
      }
    }

    return res.status(500).json({
      error: lastError || "All OpenRouter models failed. Check the API key.",
    });
  } catch (error) {
    console.error("Server Error:", error);

    return res.status(500).json({
      error: "Server error: " + (error?.message || "Unknown error"),
    });
  }
}
