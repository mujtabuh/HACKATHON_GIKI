import { useState } from 'react';
import { BookmarkCheck, BookmarkPlus, Check, ChevronDown, ExternalLink, FileText, HelpCircle, ListOrdered, ShieldAlert, X } from 'lucide-react';
import type { CitizenProfile, Programme, ProgrammeAssessment } from '../../shared/types';
import { readiness, STATUS_LABEL } from '../../shared/engine';
import { setState, useStore } from '../lib/store';
import { tr, useLang, useT } from '../i18n';
import { Button, Card, ListenButton, Progress, StatusBadge, VerificationBadge } from './ui';

export function Checklist({ programme, profile }: { programme: Programme; profile: CitizenProfile }) {
  const lang = useLang();
  const t = useT();
  const manual = useStore((s) => s.checklists[programme.id]) ?? {};
  const r = readiness(programme, profile, manual);
  const toggle = (id: string, done: boolean) => setState((s) => ({ ...s, checklists: { ...s.checklists, [programme.id]: { ...(s.checklists[programme.id] ?? {}), [id]: done } } }));
  const kindLabel = (k: string) => ({ document: { en: 'Document', ur: 'کاغذ' }, step: { en: 'Step', ur: 'قدم' }, info: { en: 'Information', ur: 'معلومات' }, verification: { en: 'Official confirmation', ur: 'سرکاری تصدیق' } } as Record<string, { en: string; ur: string }>)[k];
  return (
    <div className="rounded-2xl bg-paper p-4">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h4 className="font-bold">{t('readiness')}</h4>
        <span className="text-2xl font-extrabold text-emerald-deep" dir="ltr">{r.score}%</span>
      </div>
      <Progress value={r.score} label={t('readiness')} />
      <p className="mt-1 text-xs text-muted">{t('readinessNote')} <span dir="ltr">({r.completed}/{r.total})</span></p>
      <ul className="mt-3 space-y-1.5">
        {r.items.map((it) => (
          <li key={it.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-white px-3 py-2 hover:bg-emerald-soft/60">
              <input type="checkbox" className="size-5 accent-[#064e3b]" checked={it.done} onChange={(e) => toggle(it.id, e.target.checked)} />
              <span className={`flex-1 ${it.done ? 'text-muted line-through decoration-emerald-deep/40' : ''}`}>{tr(it.label, lang)}</span>
              <span className="rounded bg-paper-2 px-1.5 text-[0.7rem] font-semibold text-muted">{tr(kindLabel(it.kind), lang)}</span>
              <span className="sr-only">{it.done ? t('completed') : t('remaining')}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProgrammeCard({ programme: p, assessment: a, profile, defaultOpen = false }: { programme: Programme; assessment?: ProgrammeAssessment; profile: CitizenProfile; defaultOpen?: boolean }) {
  const lang = useLang();
  const t = useT();
  const [open, setOpen] = useState(defaultOpen);
  const saved = useStore((s) => s.savedProgrammes.includes(p.id));
  const speakText = {
    en: `${p.name.en}. ${a ? STATUS_LABEL[a.status].en + '. ' + a.explanation.en + ' Next step: ' + a.nextAction.en : p.description.en}`,
    ur: `${p.name.ur}۔ ${a ? STATUS_LABEL[a.status].ur + '۔ ' + a.explanation.ur + ' اگلا قدم: ' + a.nextAction.ur : p.description.ur}`,
  };
  return (
    <Card className="fade-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-extrabold text-ink">{tr(p.name, lang)}</h3>
          <p className="text-sm text-muted" lang={lang === 'ur' ? 'en' : 'ur'} dir={lang === 'ur' ? 'ltr' : 'rtl'}>{tr(p.name, lang === 'ur' ? 'en' : 'ur')}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">{a && <StatusBadge status={a.status} />}<VerificationBadge p={p} /></div>
        </div>
        <div className="flex gap-2">
          <ListenButton text={speakText} />
          <Button variant={saved ? 'ghost' : 'secondary'} icon={saved ? <BookmarkCheck className="size-5" /> : <BookmarkPlus className="size-5" />}
            onClick={() => setState((s) => ({ ...s, savedProgrammes: saved ? s.savedProgrammes.filter((x) => x !== p.id) : [...s.savedProgrammes, p.id] }))}>
            {saved ? t('saved') : t('save')}
          </Button>
        </div>
      </div>

      <p className="mt-3 text-muted">{tr(p.description, lang)}</p>

      {a && (
        <div className="mt-4 space-y-3">
          <div className="rounded-2xl border border-emerald-deep/10 p-4">
            <h4 className="mb-1 font-bold">{t('whyStatus')}</h4>
            <p>{tr(a.explanation, lang)}</p>
            {a.conditions.length > 0 && (
              <ul className="mt-3 space-y-1">
                {a.conditions.map((c) => (
                  <li key={c.id} className="flex items-start gap-2 text-sm">
                    {c.result === 'met' ? <Check className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-label="met" /> : c.result === 'not_met' ? <X className="mt-0.5 size-4 shrink-0 text-rose-700" aria-label="not met" /> : <HelpCircle className="mt-0.5 size-4 shrink-0 text-sky-700" aria-label="unknown" />}
                    <span>{tr(c.label, lang)} — <em className="not-italic font-semibold">{c.result === 'met' ? (lang === 'ur' ? 'پوری' : 'met') : c.result === 'not_met' ? (lang === 'ur' ? 'پوری نہیں' : 'not met') : (lang === 'ur' ? 'معلوم نہیں' : 'unknown')}</em></span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-2xl bg-emerald-deep p-4 text-white">
            <h4 className="text-sm font-semibold text-white/80">{t('nextAction')}</h4>
            <p className="text-lg font-semibold">{tr(a.nextAction, lang)}</p>
          </div>
        </div>
      )}

      {p.officialVerification.length > 0 && (
        <div className="mt-3 rounded-2xl bg-gold-soft p-4 text-[#4a3505]">
          <h4 className="mb-1 flex items-center gap-1.5 font-bold"><ShieldAlert className="size-4" aria-hidden />{t('officialCheck')}</h4>
          <ul className="list-disc space-y-1 ps-5 text-sm">{p.officialVerification.map((v, i) => <li key={i}>{tr(v, lang)}</li>)}</ul>
        </div>
      )}

      <button onClick={() => setOpen(!open)} aria-expanded={open} className="mt-4 flex min-h-11 w-full items-center justify-between rounded-xl px-1 font-semibold text-emerald-deep">
        {lang === 'ur' ? 'کاغذات، طریقہ کار اور تیاری' : 'Documents, procedure & readiness'}
        <ChevronDown className={`size-5 transition ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && (
        <div className="mt-2 grid gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 font-bold"><FileText className="size-4 text-gold" aria-hidden />{t('documents')}</h4>
              <ul className="list-disc space-y-1 ps-5">{p.documents.map((d, i) => <li key={i}>{tr(d, lang)}</li>)}</ul>
            </div>
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 font-bold"><ListOrdered className="size-4 text-gold" aria-hidden />{t('howToApply')}</h4>
              <ol className="list-decimal space-y-1 ps-5">{p.procedure.map((d, i) => <li key={i}>{tr(d, lang)}</li>)}</ol>
            </div>
            {p.benefitNote && <p className="rounded-xl bg-paper p-3 text-sm">{tr(p.benefitNote, lang)}</p>}
            <div className="rounded-xl border border-emerald-deep/10 p-3 text-sm">
              <h4 className="font-bold">{t('source')}</h4>
              <ul className="mt-1 space-y-1">{p.sources.map((s) => <li key={s.url}><a className="inline-flex items-center gap-1 break-all text-emerald-deep underline" href={s.url} target="_blank" rel="noopener noreferrer" dir="ltr">{s.label}<ExternalLink className="size-3.5 shrink-0" aria-hidden /></a></li>)}</ul>
              <p className="mt-2 text-muted">{t('verifiedOn')}: <span dir="ltr">{p.verification.verifiedOn}</span> — {tr(p.verification.note, lang)}</p>
            </div>
          </div>
          <Checklist programme={p} profile={profile} />
        </div>
      )}
    </Card>
  );
}
