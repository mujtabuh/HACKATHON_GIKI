import { config as loadEnv } from 'dotenv';
import { fileURLToPath as toPath } from 'node:url';
// Always load haqai/.env, whatever folder the server is started from (keys are read lazily at request time).
loadEnv({ path: toPath(new URL('../.env', import.meta.url)) });
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { AIError, providerInfo, transcribe } from './ai';
import {
  analyzeDocument, evaluateEligibility, explainResults, extractCitizenProfile, generateResolutionPlan,
} from './pipeline';
import { PROGRAMMES } from '../shared/engine';
import { ProfileSchema, DocumentSchema, mergeProfile } from '../shared/schemas';
import { EMPTY_PROFILE, type CitizenProfile, type ProfileField } from '../shared/types';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '9mb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// --- Tiny in-memory rate limiter (per IP) to protect the AI quota ---
const hits = new Map<string, number[]>();
function rateLimit(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip ?? 'x';
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (arr.length >= 40) return res.status(429).json({ ok: false, error: { code: 'rate_limited', message: 'Too many requests. Please wait a minute and try again.' } });
  arr.push(now); hits.set(ip, arr); next();
}

const clean = (s: unknown, max = 4000) => (typeof s === 'string' ? s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max) : '');
const ok = (res: Response, data: object) => res.json({ ok: true, ...data });
function fail(res: Response, e: unknown) {
  if (e instanceof AIError) {
    const status = e.code === 'rate_limited' ? 429 : e.code === 'no_provider' ? 503 : e.code === 'unsupported' ? 415 : 502;
    return res.status(status).json({ ok: false, error: { code: e.code, message: e.message } });
  }
  if (e instanceof z.ZodError) return res.status(400).json({ ok: false, error: { code: 'invalid_input', message: e.issues[0]?.message ?? 'Invalid input' } });
  console.error(e);
  return res.status(500).json({ ok: false, error: { code: 'server_error', message: 'Something went wrong. Please try again.' } });
}

const parseProfile = (p: unknown): CitizenProfile => mergeProfile(EMPTY_PROFILE, (ProfileSchema.safeParse(p ?? {}).data ?? {}) as Partial<CitizenProfile>);

app.get('/api/health', (_req, res) => {
  const p = providerInfo();
  ok(res, { ai: p ? { provider: p.name, model: p.model } : null, programmes: PROGRAMMES.length });
});

app.get('/api/programmes', (_req, res) => ok(res, { programmes: PROGRAMMES }));

/** Step 1: understand free text → profile → deterministic assessment → next question. */
app.post('/api/assess', rateLimit, async (req, res) => {
  try {
    const text = clean(req.body?.text, 2000);
    const base = parseProfile(req.body?.profile);
    const asked = z.array(z.string()).max(30).catch([]).parse(req.body?.asked) as ProfileField[];
    if (!text && !req.body?.profile) return res.status(400).json({ ok: false, error: { code: 'empty', message: 'Please describe your situation first.' } });
    const ex = text ? await extractCitizenProfile(text, base) : { profile: base, intent: 'find_assistance', language: 'en', missing: [], meta: { engine: 'rules' as const, ms: 0 } };
    const contextText = clean(req.body?.contextText, 4000) + ' ' + text;
    const { results, question } = evaluateEligibility(ex.profile, contextText, asked);
    ok(res, { profile: ex.profile, intent: ex.intent, language: ex.language, missing: ex.missing, results, question, meta: ex.meta });
  } catch (e) { fail(res, e); }
});

/** Follow-up answers are applied deterministically (no AI call). */
app.post('/api/evaluate', (req, res) => {
  try {
    const profile = parseProfile(req.body?.profile);
    const asked = z.array(z.string()).max(30).catch([]).parse(req.body?.asked) as ProfileField[];
    const { results, question } = evaluateEligibility(profile, clean(req.body?.contextText, 4000), asked);
    ok(res, { profile, results, question, meta: { engine: 'rules', ms: 0 } });
  } catch (e) { fail(res, e); }
});

app.post('/api/explain', rateLimit, async (req, res) => {
  try {
    const profile = parseProfile(req.body?.profile);
    const { results } = evaluateEligibility(profile, clean(req.body?.contextText, 4000), []);
    const out = await explainResults(profile, results);
    ok(res, out);
  } catch (e) { fail(res, e); }
});

const ALLOWED_MIME = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
const MAX_BYTES = 6 * 1024 * 1024;
const FileSchema = z.object({
  mimeType: z.string().refine((m) => ALLOWED_MIME.includes(m), 'Unsupported file type. Use a JPG, PNG, WEBP photo or a PDF.'),
  data: z.string().min(100, 'File is empty.').refine((d) => d.length * 0.75 <= MAX_BYTES, 'File is too large (max 6 MB).').refine((d) => /^[A-Za-z0-9+/=]+$/.test(d.slice(0, 2000)), 'File data is not valid.'),
});

app.post('/api/document', rateLimit, async (req, res) => {
  try {
    if (req.body?.consent !== true) return res.status(400).json({ ok: false, error: { code: 'consent_required', message: 'Please confirm you agree to send this document for AI analysis.' } });
    const file = req.body?.file ? FileSchema.parse(req.body.file) : undefined;
    const text = clean(req.body?.text, 6000);
    if (!file && !text) return res.status(400).json({ ok: false, error: { code: 'empty', message: 'Please upload a photo or paste the text of the document.' } });
    // The document is processed in memory only and never written to disk.
    const out = await analyzeDocument({ file, text: text || undefined });
    ok(res, out);
  } catch (e) { fail(res, e); }
});

app.post('/api/resolve', rateLimit, async (req, res) => {
  try {
    const text = clean(req.body?.text, 2000);
    const doc = req.body?.document ? DocumentSchema.safeParse(req.body.document).data ?? null : null;
    if (!text && !doc) return res.status(400).json({ ok: false, error: { code: 'empty', message: 'Describe your problem or upload the rejection message first.' } });
    const out = await generateResolutionPlan({ text, document: doc, profile: req.body?.profile ? parseProfile(req.body.profile) : null });
    ok(res, out);
  } catch (e) { fail(res, e); }
});

app.post('/api/transcribe', rateLimit, async (req, res) => {
  try {
    const mimeType = z.string().regex(/^audio\/[a-z0-9.+-]+(;.*)?$/i, 'Unsupported audio').parse(req.body?.mimeType).split(';')[0];
    const data = z.string().min(100).refine((d) => d.length * 0.75 <= 4 * 1024 * 1024, 'Recording too long').parse(req.body?.data);
    const out = await transcribe(data, mimeType);
    ok(res, out);
  } catch (e) { fail(res, e); }
});

app.use('/api', (_req, res) => res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Unknown API route' } }));

// --- Serve the built frontend in production ---
const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, '../dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '1h', setHeaders: (res, p) => { if (p.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache'); } }));
  app.get(/^(?!\/api).*/, (_req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(path.join(dist, 'index.html')); });
}

const port = Number(process.env.PORT) || 8787;
app.listen(port, () => {
  const p = providerInfo();
  console.log(`HaqAI API on http://localhost:${port}  |  AI: ${p ? `${p.name} (${p.model})` : 'NOT CONFIGURED — rule-based fallback active'}`);
});
