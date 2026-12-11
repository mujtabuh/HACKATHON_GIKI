// Local-only persistence (no accounts, no server storage). One JSON blob in localStorage.
import { useSyncExternalStore } from 'react';
import { EMPTY_PROFILE, type CitizenProfile, type Lang, type ProgrammeAssessment } from '../../shared/types';
import type { DocumentAnalysis, ResolvePlan } from '../../shared/schemas';

export interface SavedPlan { id: string; at: number; title: { en: string; ur: string }; plan: ResolvePlan; programmeId: string | null; reference?: string | null; steps: Record<number, boolean> }
export interface SavedDoc { id: string; at: number; analysis: DocumentAnalysis }
export interface Trial { id: string; scenario: 'A' | 'B' | 'C'; startedAt: number; endedAt: number; correct: boolean }
export interface State {
  settings: { lang: Lang; hc: boolean; scale: 'md' | 'lg' | 'xl'; showEnglish: boolean };
  profile: CitizenProfile;
  lastAssessment: { text: string; results: ProgrammeAssessment[]; at: number } | null;
  savedProgrammes: string[];
  checklists: Record<string, Record<string, boolean>>;
  plans: SavedPlan[];
  docs: SavedDoc[];
  metrics: { assessments: number; documents: number; plans: number; timings: { kind: 'assess' | 'document' | 'resolve'; ms: number; engine: string }[] };
  trials: Trial[];
  baselines: Partial<Record<'A' | 'B' | 'C', number>>;
}

const KEY = 'haqai:v1';
const DEFAULT: State = {
  settings: { lang: 'ur', hc: false, scale: 'md', showEnglish: true },
  profile: EMPTY_PROFILE,
  lastAssessment: null,
  savedProgrammes: [],
  checklists: {},
  plans: [],
  docs: [],
  metrics: { assessments: 0, documents: 0, plans: 0, timings: [] },
  trials: [],
  baselines: {},
};

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const s = JSON.parse(raw);
    return { ...DEFAULT, ...s, settings: { ...DEFAULT.settings, ...s.settings }, metrics: { ...DEFAULT.metrics, ...s.metrics } };
  } catch { return DEFAULT; }
}

let state: State = load();
const listeners = new Set<() => void>();
export function getState() { return state; }
export function setState(fn: (s: State) => State) {
  state = fn(state);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
  listeners.forEach((l) => l());
}
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => sel(state));
}
export function clearAll() {
  localStorage.removeItem(KEY);
  sessionStorage.clear();
  const lang = state.settings.lang;
  state = { ...DEFAULT, settings: { ...DEFAULT.settings, lang } };
  listeners.forEach((l) => l());
}
export function recordTiming(kind: 'assess' | 'document' | 'resolve', ms: number, engine: string) {
  setState((s) => ({
    ...s,
    metrics: {
      ...s.metrics,
      assessments: s.metrics.assessments + (kind === 'assess' ? 1 : 0),
      documents: s.metrics.documents + (kind === 'document' ? 1 : 0),
      plans: s.metrics.plans + (kind === 'resolve' ? 1 : 0),
      timings: [...s.metrics.timings, { kind, ms, engine }].slice(-200),
    },
  }));
}
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

// Hand-off between pages (kept in memory for this tab only; documents are not persisted).
export const handoff: { document?: DocumentAnalysis | null; docPreview?: string | null } = {};
