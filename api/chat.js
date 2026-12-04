export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { contents } = req.body;
    const key = process.env.GEMINI_API_KEY;
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents })
    });
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: data?.error?.message || 'Gemini error' });
    const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || 'No reply';
    res.status(200).json({ reply: text });
  } catch (e) {
    res.status(500).json({ error: 'Server error' });
  }
}
