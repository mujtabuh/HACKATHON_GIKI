import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ClipboardCopy, ExternalLink, FileCheck2, HelpCircle, Printer, Save, Send, ShieldQuestion, Wrench, X } from 'lucide-react';
import { getProgramme } from '../../shared/engine';
import { DEMO_TEXTS } from '../../shared/samples';
import type { Meta } from '../../shared/types';
import type { DocumentAnalysis, ResolvePlan } from '../../shared/schemas';
import { api } from '../lib/api';
import { handoff, recordTiming, setState, uid, useStore } from '../lib/store';
import { tr, useLang, useT } from '../i18n';
import { Button, Card, EngineBadge, ErrorBox, ListenButton, Loading, MicButton, PageTitle, Progress } from '../components/ui';
import { DocUploader } from '../components/DocUploader';

export function PlanView({ plan, meta, steps, onToggle, savedId, onSave }: { plan: ResolvePlan; meta?: Meta | null; steps: Record<number, boolean>; onToggle: (i: number, v: boolean) => void; savedId?: string | null; onSave?: () => void }) {
  const lang = useLang();
  const t = useT();
  const [gLang, setGLang] = useState(lang);
  const [draft, setDraft] = useState({ en: plan.grievance.en, ur: plan.grievance.ur });
  const [copied, setCopied] = useState(false);
  const programme = plan.programmeId ? getProgramme(plan.programmeId) : null;
  const done = plan.steps.filter((_, i) => steps[i]).length;
  const pct = Math.round((done / plan.steps.length) * 100);
  const speakText = {
    en: `${plan.issueSummary.en}. ${plan.steps.map((s, i) => `Step ${i + 1}: ${s.en}`).join(' ')}`,
    ur: `${plan.issueSummary.ur}۔ ${plan.steps.map((s, i) => `قدم ${i + 1}: ${s.ur}`).join(' ')}`,
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(draft[gLang]); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  };
  return (
    <div className="space-y-5 fade-up">
      <Card className="border-s-8 border-s-emerald-deep">
        <p className="text-sm font-semibold text-gold">{t('issue')}</p>
        <h2 className="text-2xl font-extrabold text-ink">{tr(plan.issueSummary, lang)}</h2>
        {programme && <p className="mt-1 text-muted">{tr(programme.name, lang)}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-3"><ListenButton text={speakText} />{meta && <EngineBadge meta={meta} />}</div>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <h3 className="flex items-center gap-2 text-lg font-bold text-emerald-deep"><CheckCircle2 className="size-5" aria-hidden />{t('confirmed')}</h3>
          <p className="mb-3 text-xs font-semibold text-muted">{t('confirmedNote')}</p>
          {plan.confirmed.length ? <ul className="space-y-2">{plan.confirmed.map((c, i) => (
            <li key={i} className="rounded-xl bg-emerald-soft/70 p-3"><span className="me-2 rounded bg-white px-1.5 text-[0.7rem] font-bold uppercase text-emerald-deep">{c.source === 'document' ? (lang === 'ur' ? 'کاغذ' : 'document') : (lang === 'ur' ? 'آپ' : 'you')}</span><span dir="auto">{tr(c, lang)}</span></li>
          ))}</ul> : <p className="text-muted">—</p>}
        </Card>
        <Card>
          <h3 className="flex items-center gap-2 text-lg font-bold text-[#6b4c00]"><ShieldQuestion className="size-5" aria-hidden />{t('possible')}</h3>
          <p className="mb-3 text-xs font-semibold text-muted">{t('possibleNote')}</p>
          {plan.possible.length ? <ul className="space-y-2">{plan.possible.map((c, i) => <li key={i} className="rounded-xl border border-dashed border-gold/60 bg-gold-soft/50 p-3" dir="auto">{tr(c, lang)}</li>)}</ul> : <p className="text-muted">—</p>}
        </Card>
      </div>

      {(plan.clarifyingQuestions.length > 0 || plan.missingDocuments.length > 0 || plan.inconsistencies.length > 0) && (
        <div className="grid gap-5 md:grid-cols-3">
          {[{ k: 'questions' as const, items: plan.clarifyingQuestions, Icon: HelpCircle }, { k: 'missingDocs' as const, items: plan.missingDocuments, Icon: FileCheck2 }, { k: 'inconsistencies' as const, items: plan.inconsistencies, Icon: AlertCircle }]
            .filter((x) => x.items.length).map(({ k, items, Icon }) => (
              <Card key={k}><h3 className="mb-2 flex items-center gap-2 font-bold"><Icon className="size-5 text-gold" aria-hidden />{t(k)}</h3><ul className="list-disc space-y-1 ps-5">{items.map((q, i) => <li key={i} dir="auto">{tr(q, lang)}</li>)}</ul></Card>
            ))}
        </div>
      )}

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xl font-bold">{t('plan')}</h3>
          <span className="font-extrabold text-emerald-deep" dir="ltr">{done}/{plan.steps.length} · {pct}%</span>
        </div>
        <Progress value={pct} label={t('progress')} />
        <ol className="mt-4 space-y-2">
          {plan.steps.map((s, i) => (
            <li key={i}>
              <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl bg-paper p-3 hover:bg-emerald-soft/60">
                <input type="checkbox" className="mt-1 size-5 shrink-0 accent-[#064e3b]" checked={!!steps[i]} onChange={(e) => onToggle(i, e.target.checked)} />
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-deep text-sm font-bold text-white">{i + 1}</span>
                <span className={`flex-1 text-lg ${steps[i] ? 'text-muted line-through' : ''}`} dir="auto">{tr(s, lang)}</span>
              </label>
            </li>
          ))}
        </ol>
        <div className="mt-4 rounded-xl bg-gold-soft p-4 text-[#4a3505]">
          <h4 className="font-bold">{t('whereVerify')}</h4>
          <p dir="auto">{tr(plan.whereToVerify, lang)}</p>
          {programme && <ul className="mt-2 space-y-1 text-sm">{programme.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all font-semibold underline" dir="ltr">{s.label}<ExternalLink className="size-3.5" aria-hidden /></a></li>)}</ul>}
        </div>
      </Card>

      <Card>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xl font-bold">{t('grievance')}</h3>
          <div role="tablist" className="flex rounded-xl bg-paper-2 p-1">
            {(['ur', 'en'] as const).map((l) => (
              <button key={l} role="tab" aria-selected={gLang === l} onClick={() => setGLang(l)} className={`min-h-10 rounded-lg px-4 font-semibold ${gLang === l ? 'bg-white text-emerald-deep shadow-sm' : 'text-muted'}`}>{l === 'ur' ? 'اردو' : 'English'}</button>
            ))}
          </div>
        </div>
        <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-900">{t('grievanceNote')}</p>
        <textarea aria-label={t('grievance')} value={draft[gLang]} onChange={(e) => setDraft({ ...draft, [gLang]: e.target.value })} rows={14} dir={gLang === 'ur' ? 'rtl' : 'ltr'} lang={gLang}
          className="w-full rounded-2xl border border-emerald-deep/20 bg-paper p-4 font-[inherit] leading-relaxed outline-none focus:border-emerald-deep" />
        <div className="print-area hidden print:block" dir={gLang === 'ur' ? 'rtl' : 'ltr'}>{draft[gLang]}</div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={copy} icon={<ClipboardCopy className="size-5" />}>{copied ? t('copied') : t('copy')}</Button>
          <Button variant="secondary" onClick={() => window.print()} icon={<Printer className="size-5" />}>{t('print')}</Button>
          {onSave && <Button onClick={onSave} disabled={!!savedId} icon={<Save className="size-5" />}>{savedId ? t('saved') : t('savePlan')}</Button>}
        </div>
      </Card>
    </div>
  );
}

export default function Resolve({ params }: { params: URLSearchParams }) {
  const lang = useLang();
  const t = useT();
  const profile = useStore((s) => s.profile);
  const isDemo = params.get('demo') === '1';
  const [text, setText] = useState('');
  const [doc, setDoc] = useState<DocumentAnalysis | null>(() => (params.get('from') === 'document' ? handoff.document ?? null : null));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ plan: ResolvePlan; meta: Meta } | null>(null);
  const [steps, setSteps] = useState<Record<number, boolean>>({});
  const [savedId, setSavedId] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(isDemo);
  const outRef = useRef<HTMLDivElement>(null);

  const run = async (txt = text, d = doc) => {
    if (!txt.trim() && !d) { setError(lang === 'ur' ? 'پہلے مسئلہ بتائیں یا مسترد ہونے کا پیغام شامل کریں۔' : 'Describe your problem or add the rejection message first.'); return; }
    setLoading(true); setError(null); setSavedId(null); setSteps({});
    const start = performance.now();
    try {
      const r = await api.resolve(txt.trim(), d, profile.assistanceTypes.length || profile.province ? profile : null);
      setResult({ plan: r.plan, meta: r.meta });
      recordTiming('resolve', performance.now() - start, r.meta.engine);
      setTimeout(() => outRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (doc && params.get('from') === 'document') run('', doc); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const save = () => {
    if (!result) return;
    const id = uid();
    setState((s) => ({ ...s, plans: [{ id, at: Date.now(), title: result.plan.issueSummary, plan: result.plan, programmeId: result.plan.programmeId, reference: doc?.referenceNumber ?? null, steps }, ...s.plans].slice(0, 30) }));
    setSavedId(id);
  };
  const toggle = (i: number, v: boolean) => {
    setSteps((s) => ({ ...s, [i]: v }));
    if (savedId) setState((s) => ({ ...s, plans: s.plans.map((p) => (p.id === savedId ? { ...p, steps: { ...p.steps, [i]: v } } : p)) }));
  };

  return (
    <div className="space-y-6">
      <PageTitle title={t('resolveTitle')} sub={t('resolveIntro')} icon={<Wrench className="size-7" />} />
      <Card className="space-y-4">
        <label htmlFor="problem" className="block text-lg font-bold">{t('whatHappened')}</label>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <textarea id="problem" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000}
            placeholder={lang === 'ur' ? 'مثلاً: میری مالی امداد کی درخواست مسترد ہو گئی ہے اور مجھے وجہ سمجھ نہیں آ رہی۔' : `e.g. "${DEMO_TEXTS.resolveVoice}"`}
            className="min-h-28 w-full flex-1 rounded-2xl border border-emerald-deep/20 bg-paper p-4 text-lg outline-none focus:border-emerald-deep" />
          <MicButton onText={(x) => setText(x)} />
        </div>
        <button className="min-h-11 text-sm font-semibold text-emerald-deep underline" onClick={() => setText(DEMO_TEXTS.resolveVoice)}>{lang === 'ur' ? 'مثال استعمال کریں' : 'Use an example'}</button>

        {doc ? (
          <div className="flex items-center gap-3 rounded-2xl bg-emerald-soft p-3">
            <FileCheck2 className="size-6 text-emerald-deep" aria-hidden />
            <div className="min-w-0 flex-1"><p className="font-semibold">{t('attached')}</p><p className="truncate text-sm text-muted" dir="auto">{doc.rejectionReasonVerbatim ?? doc.documentType}</p></div>
            <button className="grid size-11 place-items-center rounded-xl hover:bg-white" aria-label={t('remove')} onClick={() => setDoc(null)}><X className="size-5" /></button>
          </div>
        ) : showUpload ? (
          <div className="rounded-2xl border border-emerald-deep/10 p-4">
            <DocUploader purpose="resolve" initialSample={isDemo ? 'sample-bform-rejection' : null} autoRun={isDemo}
              onResult={(r) => { setDoc(r.analysis); setShowUpload(false); if (r.analysis.legible) run(text, r.analysis); else setError(t('blurryHelp')); }} />
          </div>
        ) : (
          <Button variant="secondary" onClick={() => setShowUpload(true)} icon={<FileCheck2 className="size-5" />}>{lang === 'ur' ? 'مسترد ہونے کا پیغام / تصویر شامل کریں' : 'Add rejection message / photo'}</Button>
        )}

        <Button size="lg" onClick={() => run()} loading={loading} icon={<Send className="size-5 rtl:rotate-180" />}>{t('makePlan')}</Button>
      </Card>

      {loading && <Loading label={lang === 'ur' ? 'تصدیق شدہ رہنمائی سے منصوبہ بنایا جا رہا ہے…' : 'Building your plan from verified guidance…'} />}
      {error && <ErrorBox message={error} onRetry={() => run()} />}
      <div ref={outRef}>{result && <PlanView key={JSON.stringify(result.plan.issueSummary) + result.meta.ms} plan={result.plan} meta={result.meta} steps={steps} onToggle={toggle} savedId={savedId} onSave={save} />}</div>
    </div>
  );
}
