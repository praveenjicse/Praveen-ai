// api/chat.js - PRAVEEN AI Backend
// Works with new index.html (systemInstruction as Object OR String)

export default async function handler(req, res) {
  // CORS - taaki browser block na kare
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const API_KEY = process.env.GEMINI_API_KEY;

  // 1. GET - Frontend check karta hai ki AI connected hai ya nahi
  if (req.method === 'GET') {
    return res.status(200).json({
      ready: !!API_KEY,
      message: API_KEY ? 'AI connected' : 'Add GEMINI_API_KEY in Vercel'
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!API_KEY) {
    return res.status(500).json({ error: 'GEMINI_API_KEY not configured in Vercel. Add it in Settings -> Environment Variables.' });
  }

  try {
    const body = req.body || {};
    let { contents, systemInstruction } = body;

    if (!contents || !Array.isArray(contents) || contents.length === 0) {
      return res.status(400).json({ error: 'No message received.' });
    }

    // 2. FIX - systemInstruction String ho ya Object, dono handle karega
    // Frontend ab { parts: [{ text: "..." }] } bhejta hai
    let finalSystemInstruction = null;

    if (typeof systemInstruction === 'string' && systemInstruction.trim()) {
      finalSystemInstruction = { parts: [{ text: systemInstruction }] };
    } else if (systemInstruction && systemInstruction.parts) {
      // Already correct format hai
      finalSystemInstruction = systemInstruction;
    } else if (systemInstruction && systemInstruction.text) {
      finalSystemInstruction = { parts: [{ text: systemInstruction.text }] };
    } else {
      // Default - agar kuch na aaye to
      finalSystemInstruction = {
        parts: [{ text: 'You are PRAVEEN AI, created by Praveen Sahu. Be accurate, friendly and concise. Reply in the language requested by the user; otherwise match the language of the user (Hindi, Hinglish or English).' }]
      };
    }

    // 3. Gemini ko call karo
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: contents,
          systemInstruction: finalSystemInstruction,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048
          }
        })
      }
    );

    const data = await geminiRes.json().catch(() => ({}));

    if (!geminiRes.ok) {
      console.error('Gemini Error:', data);
      const msg = data?.error?.message || `Gemini API error (${geminiRes.status})`;
      // Agar Key galat / expire hai to saaf bata dega
      return res.status(500).json({ error: msg });
    }

    // 4. Reply nikalna - Gemini ka format
    const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';

    if (!reply) {
      return res.status(500).json({ error: 'No response received from AI provider.' });
    }

    return res.status(200).json({ reply });

  } catch (err) {
    console.error('Server Error:', err);
    return res.status(500).json({ error: 'Server error: ' + err.message });
  }
}
