// Typed API client with consistent error handling.
import type { CitizenProfile, Meta, ProfileField, ProgrammeAssessment, Question, Programme } from '../../shared/types';
import type { DocumentAnalysis, ResolvePlan } from '../../shared/schemas';

export class ApiError extends Error { constructor(public code: string, message: string) { super(message); } }

async function post<T>(url: string, body: unknown, timeoutMs = 60000): Promise<T> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) throw new ApiError('offline', 'You are offline. New AI analysis needs an internet connection. Your saved guidance still works.');
  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    throw new ApiError('network', (e as Error).name === 'TimeoutError' ? 'The request took too long. Please try again.' : 'Could not reach the HaqAI server. Check your internet connection.');
  }
  let j: { ok: boolean; error?: { code: string; message: string } } & T;
  try { j = await res.json(); } catch { throw new ApiError('bad_response', `Server error (${res.status}).`); }
  if (!j.ok) throw new ApiError(j.error?.code ?? 'error', j.error?.message ?? 'Something went wrong.');
  return j;
}

export interface AssessResponse { profile: CitizenProfile; intent: string; language: string; missing: string[]; results: ProgrammeAssessment[]; question: Question | null; meta: Meta }
export const api = {
  health: async () => {
    try { const r = await fetch('/api/health'); return (await r.json()) as { ok: boolean; ai: { provider: string; model: string } | null }; } catch { return null; }
  },
  programmes: async (): Promise<Programme[] | null> => {
    try { const r = await fetch('/api/programmes'); const j = await r.json(); return j.programmes; } catch { return null; }
  },
  assess: (text: string, profile: CitizenProfile | null, asked: ProfileField[]) => post<AssessResponse>('/api/assess', { text, profile, asked }),
  explain: (profile: CitizenProfile, contextText: string) => post<{ explanation: { en: string; ur: string }; meta: Meta }>('/api/explain', { profile, contextText }),
  document: (body: { file?: { mimeType: string; data: string }; text?: string }) => post<{ analysis: DocumentAnalysis; meta: Meta }>('/api/document', { ...body, consent: true }, 90000),
  resolve: (text: string, document: DocumentAnalysis | null, profile: CitizenProfile | null) => post<{ plan: ResolvePlan; matches: { programmeId: string; barrierId: string }[]; meta: Meta }>('/api/resolve', { text, document, profile }, 90000),
  transcribe: (data: string, mimeType: string) => post<{ text: string }>('/api/transcribe', { data, mimeType }, 100000),
};
