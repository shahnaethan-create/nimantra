// Nimantra AI endpoint (Cloudflare Pages Function). Served at /api/card.
//
// Add ONE of these as a *secret* in Cloudflare (Settings > Variables and Secrets):
//   GEMINI_API_KEY     free key from Google AI Studio (aistudio.google.com)
//   ANTHROPIC_API_KEY  paid key from console.anthropic.com (best writing quality)
// Optional plain variables:
//   GEMINI_MODEL       model id to use, default "gemini-flash-latest"
//   ANTHROPIC_MODEL    model id to use, default "claude-haiku-5-5"
//   DAILY_LIMIT_PER_IP cards one visitor may make per day, default 40

const MOTIFS = ['diyas','marigold','fireworks','lanterns','crescent','mandala','flowers','confetti','hearts','christmas','snow','kites','colors','sun','leaves','moon','waves','flag','rings','cake','stars','candles','menorah','pumpkins','eggs','lotus','cap','baby','house','pot','harvest'];
const TEXTURES = ['mandala','dots','rays','waves','none'];
const TITLE_FONTS = ['Cinzel Decorative','Playfair Display','Great Vibes','Abril Fatface','Yatra One','Rozha One','Baloo 2','Pacifico','Amiri','Marcellus'];
const BODY_FONTS = ['Marcellus','Poppins','Hind','Lora','Amiri','Baloo 2','Playfair Display'];

// Keep this text the same as AI_RULES in index.html.
const RULES = `You are Nimantra, an expert invitation-card designer and copywriter who knows the festivals and customs of every culture.
You receive INPUT JSON with: mode ("create" = design a new card from the request; "edit" = change the current card as the request says), request (the user's words, any language), today, country, occasion (may be null), current (the card so far).
Reply with ONLY one JSON object, no markdown, with exactly these keys:
{"occasion":string,"kicker":string,"greeting":string,"title":string,"hosts":string,"message":string,"date":string,"time":string,"venue":string,"extra":string,"rsvp":string,"style":{"layout":string,"motif":string,"texture":string,"titleFont":string,"bodyFont":string,"palette":{"bg1":"#rrggbb","bg2":"#rrggbb","acc":"#rrggbb","ink":"#rrggbb","pop":"#rrggbb"}}}
Allowed values:
layout: frame | arch | poster | halo
motif: ${MOTIFS.join(' | ')}
texture: ${TEXTURES.join(' | ')}
titleFont: ${TITLE_FONTS.join(' | ')}
bodyFont: ${BODY_FONTS.join(' | ')}
Writing rules:
- Language: write every text field in the language the user asks for; if they name none, use the language the request is written in. Use that language's native script. Keep one language across the card, except "greeting" may be a traditional greeting in the festival's own language.
- title: the heart of the card, at most 32 characters (e.g. "Riya turns 7", "Diwali Night", "Arjun & Meera").
- kicker: a short lead-in such as "You're invited to" (at most 40 characters). greeting: a short festive greeting or blessing (at most 40 characters), or "".
- message: 1 or 2 warm, specific sentences about this occasion and its customs (at most 170 characters).
- hosts: who is inviting, only if the user gave names (e.g. "With love, the Sharma family"); otherwise keep the current value or "".
- date, time, venue, rsvp, extra: ONLY facts the user gave. Never invent phone numbers, addresses, names, prices or dates. Write dates in full in the card's language (e.g. "Saturday, 6 November 2027"); work out words like "next Sunday" from today.
- In "edit" mode change only what the request asks for and copy every other field exactly from current.
Design rules:
- Pick the motif, palette and fonts that fit the occasion's culture (Diwali: diyas, maroon and gold; Eid: crescent, emerald and gold; Holi: colors; Lunar New Year: lanterns, red and gold; Christmas: christmas; weddings: rings or marigold; children: confetti or cake).
- ink must be easy to read on bg1 and bg2. acc is a metallic or bright accent that also reads on the background. pop is a second vivid colour.
- Script fonts (Great Vibes, Pacifico) only for short Latin-script titles. For Devanagari prefer Yatra One or Rozha One; for Arabic or Urdu prefer Amiri; for other non-Latin scripts prefer Baloo 2 or Hind.`;

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});
const clip = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

// Simple per-visitor daily limit. It lives in memory, so it is a speed bump, not a wall.
const hits = new Map();
function overLimit(ip, limit) {
  const day = new Date().toISOString().slice(0, 10), key = ip + '|' + day;
  const n = (hits.get(key) || 0) + 1;
  hits.set(key, n);
  if (hits.size > 5000) hits.clear();
  return n > limit;
}

export async function onRequestGet({ env }) {
  return json({ ai: !!(env.GEMINI_API_KEY || env.ANTHROPIC_API_KEY), provider: env.ANTHROPIC_API_KEY ? 'claude' : env.GEMINI_API_KEY ? 'gemini' : null });
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin');
  if (origin) {
    try { if (new URL(origin).host !== new URL(request.url).host) return json({ error: 'forbidden' }, 403); }
    catch (e) { return json({ error: 'forbidden' }, 403); }
  }
  if (!env.GEMINI_API_KEY && !env.ANTHROPIC_API_KEY) return json({ error: 'nokey' }, 501);
  const ip = request.headers.get('CF-Connecting-IP') || 'anon';
  if (overLimit(ip, Number(env.DAILY_LIMIT_PER_IP || 40))) return json({ error: 'busy' }, 429);

  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'bad_request' }, 400); }
  const cur = body && typeof body.current === 'object' && body.current ? body.current : {};
  const input = {
    mode: body.mode === 'create' ? 'create' : 'edit',
    request: clip(body.request, 800),
    today: clip(body.today, 60),
    country: clip(body.country, 60),
    occasion: body.occasion && typeof body.occasion === 'object' ? {
      name: clip(body.occasion.name, 80), greeting: clip(body.occasion.greeting, 80),
      usual_month: clip(body.occasion.usual_month, 20), regions: clip(body.occasion.regions, 60)
    } : null,
    current: JSON.parse(JSON.stringify(cur, (k, v) => (typeof v === 'string' ? v.slice(0, 300) : v)))
  };
  if (!input.request.trim()) return json({ error: 'bad_request' }, 400);
  const user = 'INPUT JSON:\n' + JSON.stringify(input).slice(0, 8000);

  try {
    const text = env.ANTHROPIC_API_KEY ? await askClaude(env, user) : await askGemini(env, user);
    const card = parseJSON(text);
    if (!card) return json({ error: 'bad_ai_output' }, 502);
    return json({ card });
  } catch (e) {
    const busy = e.status === 429 || e.status === 529;
    return json({ error: busy ? 'busy' : 'ai_failed', detail: String(e.message || e).slice(0, 300) }, busy ? 429 : 502);
  }
}

async function askGemini(env, user) {
  const model = env.GEMINI_MODEL || 'gemini-flash-latest';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: RULES }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.9, maxOutputTokens: 4096 }
    })
  });
  if (!r.ok) { const e = new Error(`Gemini ${r.status}: ${(await r.text()).slice(0, 300)}`); e.status = r.status; throw e; }
  const j = await r.json();
  const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
  return parts.filter(p => !p.thought).map(p => p.text || '').join('');
}

async function askClaude(env, user) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: env.ANTHROPIC_MODEL || 'claude-haiku-5-5', max_tokens: 1500, system: RULES, messages: [{ role: 'user', content: user }] })
  });
  if (!r.ok) { const e = new Error(`Claude ${r.status}: ${(await r.text()).slice(0, 300)}`); e.status = r.status; throw e; }
  const j = await r.json();
  return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
}

function parseJSON(t) {
  if (!t) return null;
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
}
