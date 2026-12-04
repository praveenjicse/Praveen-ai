export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { contents } = req.body;
    const key = process.env.GEMINI_API_KEY;
    if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY Vercel me nahi hai' });

    // Naye models - ek fail ho to dusra try hoga
    const MODELS = ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-3.5-flash', 'gemini-2.0-flash'];
    let lastError = '';

    for (const model of MODELS) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents })
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok) {
        const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || 'No reply';
        return res.status(200).json({ reply: text });
      }
      lastError = data?.error?.message || 'Gemini error';
      // Agar model band hai (404) ya busy hai (429/503) to agla model try karo
      if (r.status === 404 || r.status === 429 || r.status === 503 || r.status === 500) continue;
      return res.status(r.status).json({ error: lastError });
    }
    return res.status(500).json({ error: lastError || 'Sab models busy hai, thodi der baad try karo' });
  } catch (e) {
    res.status(500).json({ error: 'Server error' });
  }
}
