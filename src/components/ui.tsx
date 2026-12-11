import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertTriangle, BadgeCheck, CheckCircle2, CircleHelp, Cpu, FileWarning, Loader2, Mic, Square, Volume2, XCircle, ShieldAlert } from 'lucide-react';
import type { EligibilityStatus, Lang, Meta, Programme } from '../../shared/types';
import { STATUS_LABEL } from '../../shared/engine';
import { speak, stopSpeaking, ttsAvailable, useVoiceInput } from '../lib/speech';
import { tr, useLang, useT } from '../i18n';

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'gold'; size?: 'md' | 'lg'; icon?: ReactNode; loading?: boolean };
export function Button({ variant = 'primary', size = 'md', icon, loading, children, className = '', disabled, ...rest }: BtnProps) {
  const v = {
    primary: 'bg-emerald-deep text-white hover:bg-emerald-ink shadow-sm',
    secondary: 'bg-white text-emerald-deep border border-emerald-deep/25 hover:border-emerald-deep/60 hover:bg-emerald-soft',
    ghost: 'text-emerald-deep hover:bg-emerald-soft',
    gold: 'bg-gold text-white hover:brightness-95 shadow-sm',
  }[variant];
  const s = size === 'lg' ? 'min-h-14 px-6 text-lg' : 'min-h-11 px-4 text-base';
  return (
    <button {...rest} disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed ${v} ${s} ${className}`}>
      {loading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : icon}
      <span>{children}</span>
    </button>
  );
}

export function Card({ children, className = '', ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={`card p-5 sm:p-6 ${className}`}>{children}</div>;
}

const STATUS_STYLE: Record<EligibilityStatus, { cls: string; Icon: typeof CheckCircle2 }> = {
  potentially_eligible: { cls: 'bg-emerald-soft text-emerald-deep border-emerald-deep/30', Icon: CheckCircle2 },
  official_verification_required: { cls: 'bg-gold-soft text-[#6b4c00] border-gold/40', Icon: ShieldAlert },
  needs_info: { cls: 'bg-sky-50 text-sky-900 border-sky-300', Icon: CircleHelp },
  not_met: { cls: 'bg-rose-50 text-rose-900 border-rose-300', Icon: XCircle },
};
export function StatusBadge({ status }: { status: EligibilityStatus }) {
  const lang = useLang();
  const { cls, Icon } = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold ${cls}`}>
      <Icon className="size-4 shrink-0" aria-hidden /> {tr(STATUS_LABEL[status], lang)}
    </span>
  );
}

export function VerificationBadge({ p }: { p: Programme }) {
  const lang = useLang();
  const v = p.verification.status;
  const label = v === 'verified_official' ? { en: 'Verified from official source', ur: 'سرکاری ذریعے سے تصدیق شدہ' }
    : v === 'partially_verified' ? { en: 'Partially verified', ur: 'جزوی طور پر تصدیق شدہ' }
    : { en: 'Demonstration data — not verified', ur: 'نمائشی ڈیٹا — تصدیق شدہ نہیں' };
  const cls = v === 'verified_official' ? 'text-emerald-deep bg-emerald-soft' : v === 'partially_verified' ? 'text-[#6b4c00] bg-gold-soft' : 'text-rose-900 bg-rose-50';
  const Icon = v === 'unverified_demo' ? FileWarning : BadgeCheck;
  return <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${cls}`}><Icon className="size-3.5" aria-hidden />{tr(label, lang)}</span>;
}

export function EngineBadge({ meta }: { meta?: Meta | null }) {
  if (!meta) return null;
  const ai = meta.engine === 'gemini' || meta.engine === 'openai';
  const label = ai ? `AI · ${meta.model ?? meta.engine}` : meta.engine === 'scripted' ? 'Scripted demonstration' : 'Rule-based (no AI)';
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted" dir="ltr">
      <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${ai ? 'bg-emerald-soft text-emerald-deep' : 'bg-paper-2 text-ink'}`}>
        <Cpu className="size-3.5" aria-hidden /> {label}
      </span>
      <span>{(meta.ms / 1000).toFixed(1)}s</span>
      {meta.notice && <span className="text-[#6b4c00]">{meta.notice}</span>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useT();
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-rose-950">
      <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="flex-1"><p>{message}</p>{onRetry && <button className="mt-2 font-semibold underline" onClick={onRetry}>{t('tryAgain')}</button>}</div>
    </div>
  );
}

export function ListenButton({ text, className = '' }: { text: { en: string; ur: string }; className?: string }) {
  const lang = useLang();
  const t = useT();
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => () => stopSpeaking(), []);
  if (!ttsAvailable()) return null;
  return (
    <span className={`inline-flex flex-col ${className}`}>
      <Button variant="secondary" icon={playing ? <Square className="size-4" /> : <Volume2 className="size-5" />} aria-pressed={playing}
        onClick={() => {
          if (playing) { stopSpeaking(); setPlaying(false); return; }
          const r = speak(text, lang, () => setPlaying(false));
          setNote(r === 'fallback_en' ? 'No Urdu voice on this device — reading in English.' : null);
          setPlaying(r !== 'unsupported');
        }}>
        {playing ? t('stop') : t('listen')}
      </Button>
      {note && <span className="mt-1 text-xs text-muted" dir="ltr">{note}</span>}
    </span>
  );
}

export function MicButton({ onText, big = false, label }: { onText: (t: string, final: boolean) => void; big?: boolean; label?: string }) {
  const lang = useLang();
  const t = useT();
  const v = useVoiceInput(lang, onText);
  const listening = v.state === 'listening';
  const status = v.state === 'transcribing' ? t('transcribing') : listening ? t(v.mode === 'recorder' ? 'recording' : 'listening') : label ?? t('tapToSpeak');
  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" onClick={v.toggle} aria-pressed={listening} aria-label={status} disabled={v.state === 'transcribing'}
        className={`grid place-items-center rounded-full text-white transition ${listening ? 'bg-gold listening' : 'bg-emerald-deep hover:bg-emerald-ink'} ${big ? 'size-28 shadow-lg' : 'size-14'}`}>
        {v.state === 'transcribing' ? <Loader2 className={`${big ? 'size-11' : 'size-6'} animate-spin`} /> : <Mic className={big ? 'size-12' : 'size-6'} aria-hidden />}
      </button>
      {big ? <span className="text-sm font-semibold text-emerald-deep" aria-live="polite">{status}</span> : v.state !== 'idle' && <span className="text-xs font-semibold text-emerald-deep" aria-live="polite">{status}</span>}
      {v.error && <span role="status" className="max-w-xs text-center text-sm text-rose-800">{v.error}</span>}
    </div>
  );
}

export function Progress({ value, label }: { value: number; label?: string }) {
  return (
    <div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-paper-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={label}>
        <div className="h-full rounded-full bg-gradient-to-r from-emerald-deep to-emerald-600 transition-all duration-500" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function Loading({ label }: { label: string }) {
  return <div role="status" className="flex items-center gap-3 rounded-xl bg-emerald-soft p-4 text-emerald-deep"><Loader2 className="size-5 animate-spin" aria-hidden />{label}</div>;
}

export function PageTitle({ title, sub, icon }: { title: string; sub?: string; icon?: ReactNode }) {
  return (
    <div className="mb-6 flex items-start gap-4">
      {icon && <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald-soft text-emerald-deep">{icon}</div>}
      <div><h1 className="text-2xl font-extrabold tracking-tight text-emerald-deep sm:text-3xl">{title}</h1>{sub && <p className="mt-1 text-muted">{sub}</p>}</div>
    </div>
  );
}

export function Bi2({ b, lang, className = '' }: { b: { en: string; ur: string }; lang: Lang; className?: string }) {
  return <span className={className} lang={lang}>{tr(b, lang)}</span>;
}
