// Voice input (Web Speech API, else MediaRecorder + server transcription) and audio output (speechSynthesis).
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../../shared/types';
import { api } from './api';

type SR = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
const SRCtor = (): (new () => SR) | null => {
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
const blobToB64 = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b); });

export function voiceSupport() {
  if (typeof window === 'undefined') return 'none';
  if (SRCtor()) return 'browser';
  if (typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function') return 'recorder';
  return 'none';
}

// Errors that mean the browser's own speech service can't be used here (e.g. it can't reach
// Google's servers, as in Edge, Brave or embedded browsers). We then switch to recording + server transcription.
const SERVICE_ERRORS = new Set(['network', 'service-not-allowed', 'language-not-supported', 'audio-capture']);
const FALLBACK_KEY = 'haqai:voice-recorder';
const useRecorderMode = () => { try { return sessionStorage.getItem(FALLBACK_KEY) === '1'; } catch { return false; } };
const rememberRecorderMode = () => { try { sessionStorage.setItem(FALLBACK_KEY, '1'); } catch { /* ignore */ } };
const canRecord = () => typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';

/** onText receives the full transcript (replacing interim text). */
export function useVoiceInput(lang: Lang, onText: (t: string, final: boolean) => void) {
  const [state, setState] = useState<'idle' | 'listening' | 'transcribing'>('idle');
  const [mode, setMode] = useState<'browser' | 'recorder'>('browser');
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<SR | null>(null);
  const mr = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const switching = useRef(false);

  const stop = () => {
    rec.current?.stop();
    if (mr.current && mr.current.state !== 'inactive') mr.current.stop();
    window.clearTimeout(timer.current);
  };

  const startRecorder = async () => {
    setMode('recorder');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const m = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      m.ondataavailable = (ev) => { if (ev.data.size) chunks.push(ev.data); };
      m.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        window.clearTimeout(timer.current);
        const blob = new Blob(chunks, { type: m.mimeType || 'audio/webm' });
        if (blob.size < 1000) { setError('Recording was too short. Tap the mic, speak, then tap again to finish.'); setState('idle'); return; }
        setState('transcribing');
        try {
          const out = await api.transcribe(await blobToB64(blob), blob.type);
          if (out.text.trim()) onText(out.text.trim(), true);
          else setError('No speech heard. Please try again or type.');
        } catch (e) { setError((e as Error).message + ' You can type instead.'); }
        setState('idle');
      };
      mr.current = m; m.start(); setState('listening');
      timer.current = window.setTimeout(stop, 30000);
    } catch (e) {
      const denied = (e as Error)?.name === 'NotAllowedError';
      setError(denied ? 'Microphone permission was denied. You can type instead.' : 'Microphone not available. You can type instead.');
      setState('idle');
    }
  };

  const start = async () => {
    setError(null);
    const C = SRCtor();
    if (C && !useRecorderMode()) {
      setMode('browser');
      const r = new C();
      r.lang = lang === 'ur' ? 'ur-PK' : 'en-PK';
      r.interimResults = true; r.continuous = false;
      r.onresult = (e) => {
        let text = ''; let final = false;
        for (let i = 0; i < e.results.length; i++) { text += e.results[i][0].transcript; final = e.results[i].isFinal; }
        onText(text, final);
      };
      r.onerror = (e) => {
        if (SERVICE_ERRORS.has(e.error) && canRecord()) {
          // Browser speech service unavailable: record instead and let our server transcribe.
          rememberRecorderMode();
          switching.current = true;
          rec.current = null;
          void startRecorder().finally(() => { switching.current = false; });
          return;
        }
        setError(e.error === 'not-allowed' ? 'Microphone permission was denied. You can type instead.' : e.error === 'no-speech' ? 'No speech heard. Please try again or type.' : e.error === 'aborted' ? null : `Voice input problem (${e.error}). You can type instead.`);
      };
      r.onend = () => { if (!switching.current && !mr.current?.state?.startsWith('rec')) setState('idle'); };
      rec.current = r;
      try { r.start(); setState('listening'); } catch { setError('Could not start voice input.'); }
      return;
    }
    if (canRecord()) return startRecorder();
    setError('Voice input is not supported in this browser. Please type instead.');
  };

  useEffect(() => () => stop(), []);
  return { state, mode, error, start, stop, toggle: () => (state === 'listening' ? stop() : start()) };
}

// ---------------- Text to speech ----------------
function pickVoice(lang: Lang) {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  if (lang === 'ur') return voices.find((v) => v.lang.toLowerCase().startsWith('ur')) ?? null;
  return voices.find((v) => v.lang === 'en-IN' || v.lang === 'en-PK') ?? voices.find((v) => v.lang.startsWith('en')) ?? null;
}
export function ttsAvailable() { return typeof window !== 'undefined' && 'speechSynthesis' in window; }
export function hasUrduVoice() { return ttsAvailable() && !!pickVoice('ur'); }
if (ttsAvailable()) window.speechSynthesis.onvoiceschanged = () => undefined; // warm up voice list

/** Speak text. If no Urdu voice exists, falls back to the English text and reports it. */
export function speak(text: { en: string; ur: string }, lang: Lang, onEnd?: () => void): 'ok' | 'fallback_en' | 'unsupported' {
  if (!ttsAvailable()) return 'unsupported';
  window.speechSynthesis.cancel();
  let useLang: Lang = lang;
  let voice = pickVoice(lang);
  if (lang === 'ur' && !voice) { useLang = 'en'; voice = pickVoice('en'); }
  const u = new SpeechSynthesisUtterance(useLang === 'ur' ? text.ur : text.en);
  if (voice) u.voice = voice;
  u.lang = useLang === 'ur' ? 'ur-PK' : voice?.lang ?? 'en-US';
  u.rate = 0.92;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
  return useLang === lang ? 'ok' : 'fallback_en';
}
export function stopSpeaking() { if (ttsAvailable()) window.speechSynthesis.cancel(); }
