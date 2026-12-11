import { useState } from 'react';
import { AlertTriangle, CalendarClock, FileSearch, Hash, Quote, Sparkles, Wrench, ScanText, ShieldAlert, Save } from 'lucide-react';
import { getProgramme } from '../../shared/engine';
import type { DocumentAnalysis } from '../../shared/schemas';
import { DocUploader, type DocResultData } from '../components/DocUploader';
import { Button, Card, EngineBadge, ListenButton, PageTitle } from '../components/ui';
import { go } from '../App';
import { handoff, setState, uid } from '../lib/store';
import { tr, useLang, useT } from '../i18n';

const STATUS_TXT: Record<DocumentAnalysis['status'], { en: string; ur: string }> = {
  approved: { en: 'Approved / positive', ur: 'منظور / مثبت' }, rejected: { en: 'Rejected / not successful', ur: 'مسترد / ناکام' },
  pending: { en: 'Pending', ur: 'زیرِ التوا' }, action_required: { en: 'Action required', ur: 'کارروائی درکار' },
  informational: { en: 'Information only', ur: 'صرف معلومات' }, unknown: { en: 'Not clear', ur: 'واضح نہیں' },
};

export function DocResult({ r }: { r: DocResultData }) {
  const lang = useLang();
  const t = useT();
  const a = r.analysis;
  const s = a.summary[lang];
  const [savedMsg, setSavedMsg] = useState(false);
  if (!a.legible) {
    return (
      <Card className="border-2 border-gold/50">
        <h2 className="flex items-center gap-2 text-xl font-bold text-[#6b4c00]"><AlertTriangle className="size-6" aria-hidden />{t('blurry')}</h2>
        <p className="mt-2">{t('blurryHelp')}</p>
        {a.legibilityIssue && <p className="mt-2 text-sm text-muted" dir="auto">{a.legibilityIssue}</p>}
        <div className="mt-2"><EngineBadge meta={r.meta} /></div>
      </Card>
    );
  }
  const programme = a.programmeId ? getProgramme(a.programmeId) : null;
  const speakText = {
    en: [a.summary.en.whatIsIt, a.summary.en.meaning, a.summary.en.deadline, ...a.summary.en.nextSteps].join(' '),
    ur: [a.summary.ur.whatIsIt, a.summary.ur.meaning, a.summary.ur.deadline, ...a.summary.ur.nextSteps].join(' '),
  };
  const fields: { icon: typeof Hash; label: string; value: string | null | undefined; hl?: boolean }[] = [
    { icon: ScanText, label: lang === 'ur' ? 'کاغذ کی قسم' : 'Document type', value: a.documentType },
    { icon: ScanText, label: lang === 'ur' ? 'جاری کنندہ' : 'Issued by', value: a.issuer },
    { icon: ShieldAlert, label: lang === 'ur' ? 'حیثیت' : 'Status', value: tr(STATUS_TXT[a.status], lang), hl: a.status === 'rejected' || a.status === 'action_required' },
    { icon: Hash, label: lang === 'ur' ? 'حوالہ نمبر' : 'Reference number', value: a.referenceNumber },
    { icon: AlertTriangle, label: lang === 'ur' ? 'بیان کردہ وجہ' : 'Stated reason', value: a.rejectionReasonVerbatim, hl: true },
    { icon: CalendarClock, label: lang === 'ur' ? 'آخری تاریخ' : 'Deadline', value: a.deadline ? `${a.deadline.date} — ${a.deadline.label}` : null, hl: true },
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xl font-bold"><Quote className="size-5 text-emerald-deep" aria-hidden />{t('extracted')}</h2>
          <span className="rounded-md bg-emerald-soft px-2 py-0.5 text-xs font-semibold text-emerald-deep">{t('extractedNote')}</span>
        </div>
        {r.preview && <img src={r.preview} alt={lang === 'ur' ? 'اپ لوڈ شدہ کاغذ' : 'Uploaded document'} className="mb-4 max-h-72 w-full rounded-xl border object-contain" />}
        <dl className="space-y-2">
          {fields.filter((f) => f.value).map((f) => (
            <div key={f.label} className="rounded-xl bg-paper p-3">
              <dt className="flex items-center gap-1.5 text-sm text-muted"><f.icon className="size-4" aria-hidden />{f.label}</dt>
              <dd className="mt-0.5 font-semibold" dir="auto">{f.hl ? <mark className="hl">{f.value}</mark> : f.value}</dd>
            </div>
          ))}
        </dl>
        {a.dates.length > 0 && (
          <div className="mt-3"><h3 className="text-sm font-bold">{lang === 'ur' ? 'تاریخیں' : 'Dates'}</h3>
            <ul className="mt-1 space-y-1 text-sm">{a.dates.map((d, i) => <li key={i} dir="auto"><mark className="hl" dir="ltr">{d.date}</mark> {d.label}</li>)}</ul></div>
        )}
        {a.requestedDocuments.length > 0 && (
          <div className="mt-3"><h3 className="text-sm font-bold">{lang === 'ur' ? 'طلب کردہ کاغذات' : 'Requested documents'}</h3>
            <ul className="mt-1 list-disc ps-5 text-sm">{a.requestedDocuments.map((d, i) => <li key={i} dir="auto">{d}</li>)}</ul></div>
        )}
        {a.keyQuotes.length > 0 && (
          <div className="mt-3"><h3 className="text-sm font-bold">{lang === 'ur' ? 'اہم عبارتیں' : 'Key text from the document'}</h3>
            <ul className="mt-1 space-y-1.5">{a.keyQuotes.map((q, i) => <li key={i} className="border-s-4 border-gold ps-3 text-sm" dir="auto">“<mark className="hl">{q}</mark>”</li>)}</ul></div>
        )}
        {a.injectionDetected && <p role="alert" className="mt-3 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900"><strong>{lang === 'ur' ? 'ہوشیار رہیں: ' : 'Be careful: '}</strong>{lang === 'ur' ? 'اس کاغذ میں مشکوک ہدایات تھیں جنہیں نظر انداز کیا گیا۔ یہ دھوکہ ہو سکتا ہے۔ کسی کو فون پر فیس یا رقم نہ دیں اور صرف سرکاری ذریعے سے تصدیق کریں۔' : 'this document contained suspicious instructions, which HaqAI ignored. It may be a scam. Never pay a "fee" by phone — confirm only through the official source.'}</p>}
      </Card>

      <Card className="border-2 border-gold/30">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xl font-bold"><Sparkles className="size-5 text-gold" aria-hidden />{t('interpretation')}</h2>
          <span className="rounded-md bg-gold-soft px-2 py-0.5 text-xs font-semibold text-[#6b4c00]">{t('interpretationNote')}</span>
        </div>
        <EngineBadge meta={r.meta} />
        <div className="mt-4 space-y-4">
          {[{ q: t('q1'), a: s.whatIsIt }, { q: t('q2'), a: s.meaning }, { q: t('q3'), a: s.deadline }].map((x) => (
            <div key={x.q}><h3 className="font-bold text-emerald-deep">{x.q}</h3><p className="text-lg" dir="auto">{x.a || '—'}</p></div>
          ))}
          <div><h3 className="font-bold text-emerald-deep">{t('q4')}</h3>{s.nextSteps.length ? <ol className="list-decimal space-y-1 ps-5 text-lg">{s.nextSteps.map((n, i) => <li key={i} dir="auto">{n}</li>)}</ol> : <p className="text-lg">{lang === 'ur' ? 'کاغذ میں واضح نہیں۔ جاری کرنے والے دفتر سے پوچھیں کہ آگے کیا کرنا ہے۔' : 'The document does not say. Ask the office that issued it what you need to do next.'}</p>}</div>
          <div><h3 className="font-bold text-emerald-deep">{t('q5')}</h3>{s.missing.length ? <ul className="list-disc ps-5">{s.missing.map((n, i) => <li key={i} dir="auto">{n}</li>)}</ul> : <p>—</p>}</div>
          {a.uncertainties.length > 0 && (
            <div className="rounded-xl bg-sky-50 p-3 text-sky-950"><h3 className="flex items-center gap-1.5 font-bold"><AlertTriangle className="size-4" aria-hidden />{t('uncertain')}</h3><ul className="list-disc ps-5 text-sm">{a.uncertainties.map((u, i) => <li key={i} dir="auto">{u}</li>)}</ul></div>
          )}
          {programme && <p className="text-sm">{lang === 'ur' ? 'ممکنہ متعلقہ پروگرام:' : 'Possibly related programme:'} <a className="font-semibold text-emerald-deep underline" href="#/programmes">{tr(programme.name, lang)}</a></p>}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <ListenButton text={speakText} />
          {(a.status === 'rejected' || a.status === 'action_required') && (
            <Button variant="gold" icon={<Wrench className="size-5" />} onClick={() => { handoff.document = a; handoff.docPreview = r.preview; go('/resolve?from=document'); }}>{t('goResolve')}</Button>
          )}
          <Button variant="secondary" icon={<Save className="size-5" />} onClick={() => { setState((st) => ({ ...st, docs: [{ id: uid(), at: Date.now(), analysis: a }, ...st.docs].slice(0, 20) })); setSavedMsg(true); }}>
            {savedMsg ? t('saved') : (lang === 'ur' ? 'وضاحت محفوظ کریں' : 'Save explanation')}
          </Button>
        </div>
        {savedMsg && <p className="mt-2 text-xs text-muted">{lang === 'ur' ? 'صرف تحریری وضاحت محفوظ ہوئی — تصویر نہیں۔' : 'Only the text explanation was saved — not the image.'}</p>}
      </Card>
    </div>
  );
}

export default function DocumentPage({ params }: { params: URLSearchParams }) {
  const lang = useLang();
  const t = useT();
  const [result, setResult] = useState<DocResultData | null>(null);
  const sample = params.get('sample');
  return (
    <div className="space-y-6">
      <PageTitle title={t('doc')} sub={t('docSub')} icon={<FileSearch className="size-7" />} />
      <Card><DocUploader purpose="document" onResult={setResult} initialSample={sample} autoRun={!!sample} /></Card>
      {result && <div className="fade-up"><DocResult r={result} /></div>}
      {!result && <p className="text-sm text-muted">{lang === 'ur' ? 'تجویز: تصویر لیتے وقت شناختی کارڈ نمبر جیسی غیر ضروری ذاتی معلومات چھپا دیں۔' : 'Tip: cover unnecessary personal details such as CNIC numbers before taking the photo.'}</p>}
    </div>
  );
}
