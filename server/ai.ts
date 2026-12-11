// Thin, dependency-free AI provider layer (Gemini or OpenAI) with JSON output,
// timeouts, one retry on malformed JSON, and typed errors for graceful fallback.
import type { ZodType } from 'zod';

export type AIErrorCode = 'no_provider' | 'rate_limited' | 'network' | 'bad_response' | 'unsupported';
export class AIError extends Error {
  constructor(public code: AIErrorCode, message: string) { super(message); }
}

export type Part = { text: string } | { mimeType: string; data: string };

// Lite answers in ~1-3 s; full Flash is a slower 'thinking' model, used only as a fallback.
const GEMINI_FALLBACK_MODELS = ['gemini-flash-lite-latest', 'gemini-flash-latest'];

export function providerInfo() {
  const pref = (process.env.AI_PROVIDER || '').toLowerCase();
  const gKey = process.env.GEMINI_API_KEY;
  const oKey = process.env.OPENAI_API_KEY;
  if ((pref === 'gemini' || !pref) && gKey) return { name: 'gemini' as const, model: process.env.GEMINI_MODEL || GEMINI_FALLBACK_MODELS[0] };
  if ((pref === 'openai' || !pref) && oKey) return { name: 'openai' as const, model: process.env.OPENAI_MODEL || 'gpt-4o-mini' };
  if (gKey) return { name: 'gemini' as const, model: process.env.GEMINI_MODEL || GEMINI_FALLBACK_MODELS[0] };
  if (oKey) return { name: 'openai' as const, model: process.env.OPENAI_MODEL || 'gpt-4o-mini' };
  return null;
}

function parseJSON(text: string): unknown {
  let t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const s = t.indexOf('{'); const e = t.lastIndexOf('}');
  if (s >= 0 && e > s) t = t.slice(s, e + 1);
  return JSON.parse(t);
}

async function http(url: string, init: RequestInit, timeoutMs = 45000) {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    throw new AIError('network', `AI provider unreachable: ${(e as Error).message}`);
  }
  if (res.status === 429) throw new AIError('rate_limited', 'The AI service is busy (rate limit). Please try again in a minute.');
  return res;
}

let geminiWorkingModel: string | null = null;

async function geminiText(model: string, system: string, parts: Part[], json: boolean, timeoutMs = 45000): Promise<{ text: string; model: string }> {
  const key = process.env.GEMINI_API_KEY!;
  const candidates = geminiWorkingModel ? [geminiWorkingModel] : [model, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== model)];
  let lastErr = '';
  for (const m of candidates) {
    const res = await http(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: parts.map((p) => ('text' in p ? { text: p.text } : { inlineData: { mimeType: p.mimeType, data: p.data } })) }],
        generationConfig: { temperature: 0.2, ...(json ? { responseMimeType: 'application/json' } : {}), ...(m.includes('lite') ? {} : { thinkingConfig: { thinkingBudget: 0 } }) },
      }),
    }, timeoutMs);
    if (res.status === 404 || res.status === 410) { lastErr = `model ${m} not available`; continue; }
    if (!res.ok) {
      const body = await res.text();
      throw new AIError(res.status === 400 && body.includes('API key') ? 'no_provider' : 'bad_response', res.status === 400 && body.includes('API key') ? 'Gemini rejected the API key. Check GEMINI_API_KEY in .env.' : `Gemini error ${res.status}: ${body.slice(0, 300)}`);
    }
    const j = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    if (!text) throw new AIError('bad_response', 'Gemini returned an empty response (possibly blocked by safety filters).');
    geminiWorkingModel = m;
    return { text, model: m };
  }
  throw new AIError('bad_response', `No available Gemini model (${lastErr}). Set GEMINI_MODEL.`);
}

async function openaiText(model: string, system: string, parts: Part[], json: boolean): Promise<{ text: string; model: string }> {
  const content = parts.map((p) => {
    if ('text' in p) return { type: 'text', text: p.text };
    if (!p.mimeType.startsWith('image/')) throw new AIError('unsupported', 'With OpenAI, only images are supported. Please upload a photo or screenshot instead of a PDF.');
    return { type: 'image_url', image_url: { url: `data:${p.mimeType};base64,${p.data}` } };
  });
  const res = await http('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model, temperature: 0.2,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
      messages: [{ role: 'system', content: system }, { role: 'user', content }],
    }),
  });
  if (!res.ok) throw new AIError('bad_response', `OpenAI error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = j.choices?.[0]?.message?.content ?? '';
  if (!text) throw new AIError('bad_response', 'OpenAI returned an empty response.');
  return { text, model };
}

/** Call the configured model and validate its JSON with a zod schema. Retries once on malformed output. */
export async function callJSON<T>(system: string, parts: Part[], schema: ZodType<T>): Promise<{ data: T; model: string; engine: 'gemini' | 'openai' }> {
  const p = providerInfo();
  if (!p) throw new AIError('no_provider', 'No AI provider configured (set GEMINI_API_KEY or OPENAI_API_KEY).');
  let lastIssue = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const extra: Part[] = attempt ? [{ text: `Your previous reply was not valid JSON for the schema (${lastIssue}). Reply again with ONLY the JSON object.` }] : [];
    const out = p.name === 'gemini'
      ? await geminiText(p.model, system, [...parts, ...extra], true)
      : await openaiText(p.model, system, [...parts, ...extra], true);
    if (process.env.HAQAI_DEBUG) console.log('[ai raw]', out.text.slice(0, 2000));
    try {
      const parsed = schema.safeParse(parseJSON(out.text));
      if (parsed.success) return { data: parsed.data, model: out.model, engine: p.name };
      if (process.env.HAQAI_DEBUG) console.log('[ai invalid]', JSON.stringify(parsed.error.issues).slice(0, 800));
      lastIssue = parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    } catch (e) {
      lastIssue = (e as Error).message;
    }
  }
  throw new AIError('bad_response', `AI response failed validation: ${lastIssue}`);
}

/** Speech-to-text for recorded audio (used when the browser's own speech recognition is missing or can't reach its service). */
export async function transcribe(audioB64: string, mimeType: string): Promise<{ text: string; model: string }> {
  const p = providerInfo();
  if (!p) throw new AIError('no_provider', 'No AI provider configured for transcription.');
  if (p.name === 'gemini') {
    const out = await geminiText(p.model, 'You transcribe speech verbatim. The speaker may use Urdu, Roman Urdu, Punjabi words or English. Output only the transcript text, in the script spoken (Urdu script for Urdu). No commentary.',
      [{ mimeType, data: audioB64 }, { text: 'Transcribe this audio.' }], false, 90000); // audio can take 15-45 s
    return { text: out.text.trim(), model: out.model };
  }
  const form = new FormData();
  form.append('file', new Blob([Buffer.from(audioB64, 'base64')], { type: mimeType }), 'audio.webm');
  form.append('model', process.env.OPENAI_TRANSCRIBE_MODEL || 'whisper-1');
  const res = await http('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form }, 90000);
  if (!res.ok) throw new AIError('bad_response', `Transcription failed (${res.status}).`);
  const j = (await res.json()) as { text?: string };
  return { text: (j.text ?? '').trim(), model: process.env.OPENAI_TRANSCRIBE_MODEL || 'whisper-1' };
}
