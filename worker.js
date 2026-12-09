/**
 * Example Cloudflare Worker for EVENTOPIA AI proxy.
 * Configure OPENAI_API_KEY as a Worker secret (never put it in browser code).
 * Set ALLOWED_ORIGIN to your exact GitHub Pages/custom domain, e.g.
 * https://divyadharshinisundarganesan.github.io
 * Configure AI_PROXY_MODEL as a Worker variable if desired.
 */
const corsHeaders = (origin, allowed) => ({
  'Access-Control-Allow-Origin': origin === allowed ? allowed : 'null',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Vary': 'Origin'
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGIN || 'https://divyadharshinisundarganesan.github.io';
    const headers = corsHeaders(origin, allowed);
    if (origin !== allowed) return new Response('Origin not allowed', { status: 403 });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers });
    if (!env.OPENAI_API_KEY) return Response.json({ error: 'AI service is not configured' }, { status: 503, headers });

    try {
      const body = await request.json();
      const message = String(body.message || '').slice(0, 2000);
      const context = body.context && typeof body.context === 'object' ? body.context : {};
      if (!message.trim()) return Response.json({ error: 'Message is required' }, { status: 400, headers });
      const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: env.AI_PROXY_MODEL || 'gpt-4o-mini',
          temperature: 0.5,
          messages: [
            { role: 'system', content: 'You are EVENTOPIA Assistant, an AI guide for student events. Treat the supplied context as the only source of truth for registrations. Never claim a student is registered unless a matching registration exists in the supplied context. Be concise and practical.' },
            { role: 'user', content: `EVENTOPIA CONTEXT (JSON): ${JSON.stringify(context).slice(0, 12000)}\n\nSTUDENT MESSAGE: ${message}` }
          ]
        })
      });
      const result = await upstream.json();
      if (!upstream.ok) return Response.json({ error: 'AI provider request failed' }, { status: 502, headers });
      const reply = result.choices?.[0]?.message?.content || 'I could not prepare a response just now.';
      return Response.json({ reply: String(reply).slice(0, 5000) }, { headers });
    } catch (error) {
      return Response.json({ error: 'Invalid request or upstream error' }, { status: 400, headers });
    }
  }
};
