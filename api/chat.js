Perfect choice! OpenRouter me ek hi Key se sab chalega, aur Free model bhi milega.

Ye lo tumhara *Final `api/chat.js` for OpenRouter* - ye tumhare `index.html` se 100% match karega.

*Pehle Key lo (2 minute):*
1. `openrouter.ai` kholo -> Sign Up / Login karo
2. Upar *Keys* pe click karo -> *Create Key* dabao
3. Key copy kar lo (ye ek hi baar dikhegi)

*Ab GitHub + Vercel me:*
1. GitHub me `api/chat.js` kholo -> sab delete karo -> neeche wala code paste karo -> Commit
2. Vercel me jao -> *Settings -> Environment Variables* -> Naya add karo:
   - Name: `OPENROUTER_API_KEY`
   - Value: Jo Key copy ki thi
3. *Redeploy* dabao - Bina iske nahi chalega
// api/chat.js - PRAVEEN AI Backend - OpenRouter Version

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const API_KEY = process.env.OPENROUTER_API_KEY;

  // GET - Frontend check karta hai AI connected hai ya nahi
  if (req.method === 'GET') {
    return res.status(200).json({
      ready: !!API_KEY,
      message: API_KEY ? 'AI connected via OpenRouter' : 'Add OPENROUTER_API_KEY in Vercel'
    });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!API_KEY) return res.status(500).json({ error: 'OPENROUTER_API_KEY not configured in Vercel. Settings -> Environment Variables me add karo.' });

  try {
    const body = req.body || {};
    let { contents, systemInstruction } = body;
    if (!contents || !Array.isArray(contents) || contents.length === 0) {
      return res.status(400).json({ error: 'No message received.' });
    }

    // 1. System Instruction nikalna - String ho ya Object, dono chalega
    let systemText = 'You are PRAVEEN AI, created by Praveen Sahu. Be accurate, friendly and concise. Reply in the language requested by the user; otherwise match the language of the user (Hindi, Hinglish or English).';
    if (typeof systemInstruction === 'string' && systemInstruction.trim()) {
      systemText = systemInstruction;
    } else if (systemInstruction && systemInstruction.parts && systemInstruction.parts[0]?.text) {
      systemText = systemInstruction.parts[0].text;
    } else if (systemInstruction && systemInstruction.text) {
      systemText = systemInstruction.text;
    }

    // 2. Gemini format (parts) ko OpenRouter format (messages) me badalna
    // Frontend bhejta hai: { role: 'user', parts: [{ text: 'hi' }] }
    // OpenRouter ko chahiye: { role: 'user', content: 'hi' }
    const messages = [{ role: 'system', content: systemText }];

    for (const item of contents) {
      const text = item?.parts?.map(p => p.text).join('') || item?.content || '';
      if (!text) continue;
      // Gemini me 'model' hota hai, OpenRouter me 'assistant' hota hai
      const role = item.role === 'model' ? 'assistant' : 'user';
      messages.push({ role, content: text });
    }

    // 3. Free Models - Pehla chalega to wahi, nahi to dusra try karega
    const MODELS = [
      'meta-llama/llama-3.1-8b-instruct:free',
      'google/gemma-3-4b-it:free',
      'deepseek/deepseek-chat-v3.1:free',
      'qwen/qwen-3-235b-a22b:free'
    ];

    let lastError = '';
    for (const model of MODELS) {
      const orRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://praveen-ai.vercel.app',
          'X-Title': 'PRAVEEN AI'
        },
        body: JSON.stringify({
          model: model,
          messages: messages,
          temperature: 0.7,
          max_tokens: 2048
        })
      });

      const data = await orRes.json().catch(() => ({}));
      if (orRes.ok) {
        const reply = data?.choices?.[0]?.message?.content || '';
        if (reply) return res.status(200).json({ reply });
      }
      lastError = data?.error?.message || `Model ${model} failed (${orRes.status})`;
      console.log(`Model ${model} failed, trying next...`, lastError);
      if (orRes.status === 401) break; // Key galat hai to aage try karna bekar hai
    }

    return res.status(500).json({ error: lastError || 'All OpenRouter models failed. Key check karo.' });

  } catch (err) {
    console.error('Server Error:', err);
    return res.status(500).json({ error: 'Server error: ' + err.message });
  }
}
*Iske baad:*
- Sidebar me `🟢 AI connected via OpenRouter` aayega
- `index.html` me *kuch change mat karna*, wo jaisa hai waisa hi rahega
- Home me `Hello` likh ke bhejo, robot ab OpenRouter se bol ke jawab dega

Paste + Key add + Redeploy kar diya to bata dena, main check kar lunga kya dikh raha hai.
