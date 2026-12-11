import { ArrowRight, FileSearch, HandCoins, ShieldCheck, Wrench, MessageSquareText, Database, Scale, ListChecks, PlayCircle, Lock, WifiOff, Languages } from 'lucide-react';
import { Button, Card, MicButton } from '../components/ui';
import { go } from '../App';
import { useLang, useT } from '../i18n';
import { useStore } from '../lib/store';
import { impactSummary } from './Impact';

export const prefill = (text: string, auto = true) => { sessionStorage.setItem('haqai:prefill', text); go(`/assist${auto ? '?auto=1' : ''}`); };

export function ServiceCards() {
  const t = useT();
  const items = [
    { to: '/assist', Icon: HandCoins, title: t('find'), sub: t('findSub'), en: 'Find financial assistance', ur: 'مالی امداد تلاش کریں' },
    { to: '/document', Icon: FileSearch, title: t('doc'), sub: t('docSub'), en: 'Understand a document', ur: 'کاغذ / نوٹس سمجھیں' },
    { to: '/resolve', Icon: Wrench, title: t('resolve'), sub: t('resolveSub'), en: 'Resolve an application problem', ur: 'درخواست کا مسئلہ حل کریں' },
  ];
  const lang = useLang();
  const showEn = useStore((s) => s.settings.showEnglish);
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {items.map(({ to, Icon, title, sub, en, ur }, i) => (
        <a key={to} href={`#${to}`} className="card group flex min-h-44 flex-col gap-3 p-6 transition hover:-translate-y-0.5 hover:border-emerald-deep/40">
          <div className={`grid size-16 place-items-center rounded-2xl ${i === 2 ? 'bg-gold-soft text-[#7a5a12]' : 'bg-emerald-soft text-emerald-deep'}`}><Icon className="size-9" aria-hidden /></div>
          <div>
            <h3 className="text-xl font-bold text-ink"><span className="urdu" lang="ur">{ur}</span></h3>
            {(lang === 'en' || showEn) && <p className="font-semibold text-emerald-deep" lang="en" dir="ltr">{en}</p>}
          </div>
          <p className="text-muted">{sub}</p>
          <span className="mt-auto inline-flex items-center gap-1 font-semibold text-emerald-deep">{title}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></span>
          {i === 2 && <span className="sr-only">Signature feature</span>}
        </a>
      ))}
    </div>
  );
}

export default function Landing({ ai }: { ai: { provider: string } | null | undefined }) {
  const t = useT();
  const lang = useLang();
  const s = useStore((x) => x);
  const imp = impactSummary(s);
  const steps = [
    { Icon: MessageSquareText, en: 'You speak or type', ur: 'آپ بولیں یا لکھیں', d: { en: 'Urdu, Roman Urdu or English. Voice or photo.', ur: 'اردو، رومن اردو یا انگریزی۔ آواز یا تصویر۔' } },
    { Icon: Languages, en: 'AI understands', ur: 'اے آئی سمجھتا ہے', d: { en: 'Extracts a structured profile — never guesses missing facts.', ur: 'منظم معلومات نکالتا ہے — غائب باتوں کا اندازہ نہیں لگاتا۔' } },
    { Icon: Database, en: 'Verified rules decide', ur: 'تصدیق شدہ اصول فیصلہ کرتے ہیں', d: { en: 'Deterministic checks against official programme criteria, with sources.', ur: 'سرکاری شرائط کے مطابق طے شدہ جانچ، ذرائع کے ساتھ۔' } },
    { Icon: ListChecks, en: 'You get a plan', ur: 'آپ کو منصوبہ ملتا ہے', d: { en: 'Next steps, checklist, readiness score and audio — saved offline.', ur: 'اگلے قدم، چیک لسٹ، تیاری اسکور اور آڈیو — آف لائن محفوظ۔' } },
  ];
  return (
    <div className="space-y-16">
      {/* Hero */}
      <section className="grid items-center gap-10 pt-4 lg:grid-cols-[1.25fr_1fr]">
        <div className="fade-up">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-gold-soft px-3 py-1 text-sm font-semibold text-[#6b4c00]">
            <ShieldCheck className="size-4" aria-hidden /> {t('independent')}
          </p>
          <h1 className={`font-extrabold tracking-tight text-emerald-deep ${lang === 'ur' ? 'text-4xl leading-[1.9] sm:text-5xl sm:leading-[1.8]' : 'text-4xl leading-tight sm:text-5xl'}`}>{t('heroTitle')}</h1>
          <p className="mt-3 text-2xl font-bold text-gold">{lang === 'ur' ? 'آپ کی آواز، آپ کا حق۔' : 'Your Voice. Your Rights.'}<span className="ms-3 text-lg font-semibold text-muted" lang={lang === 'ur' ? 'en' : 'ur'}>{lang === 'ur' ? 'Your Voice. Your Rights.' : <span className="urdu">آپ کی آواز، آپ کا حق۔</span>}</span></p>
          <p className="mt-5 max-w-2xl text-lg text-muted">{t('heroSub')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" onClick={() => go('/home')} icon={<ArrowRight className="size-5 rtl:rotate-180" />}>{t('start')}</Button>
            <Button size="lg" variant="secondary" onClick={() => go('/demo')} icon={<PlayCircle className="size-5" />}>{t('demo')}</Button>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-muted">
            <li className="flex items-center gap-1.5"><Lock className="size-4 text-emerald-deep" aria-hidden />{lang === 'ur' ? 'کوئی رجسٹریشن نہیں' : 'No registration, no CNIC required'}</li>
            <li className="flex items-center gap-1.5"><WifiOff className="size-4 text-emerald-deep" aria-hidden />{lang === 'ur' ? 'محفوظ رہنمائی آف لائن' : 'Saved guidance works offline'}</li>
            <li className="flex items-center gap-1.5"><Scale className="size-4 text-emerald-deep" aria-hidden />{lang === 'ur' ? 'سرکاری ذرائع کے حوالے' : 'Official sources cited'}</li>
          </ul>
        </div>
        <Card className="flex flex-col items-center gap-5 bg-gradient-to-b from-white to-emerald-soft/60 py-10 text-center">
          <p className="text-lg font-bold text-emerald-deep">{lang === 'ur' ? 'اپنا مسئلہ بول کر بتائیں' : 'Just say what you need'}</p>
          <MicButton big onText={(txt, final) => { if (final && txt.trim()) prefill(txt); }} />
          <p className="max-w-xs text-sm text-muted">{lang === 'ur' ? '"میری ماہانہ آمدنی 25 ہزار ہے، میرے تین بچے ہیں…"' : '"Meri mahana amadni 25 hazaar hai, mere teen bachay hain…"'}</p>
          <button className="min-h-11 px-3 text-sm font-semibold text-emerald-deep underline" onClick={() => go('/assist')}>{lang === 'ur' ? 'یا لکھ کر بتائیں' : 'Or type instead'}</button>
        </Card>
      </section>

      <section aria-labelledby="svc"><h2 id="svc" className="sr-only">Services</h2><ServiceCards /></section>

      {/* How it works */}
      <section aria-labelledby="how">
        <h2 id="how" className="mb-6 text-2xl font-extrabold text-emerald-deep">{t('howWorks')}</h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ Icon, en, ur, d }, i) => (
            <li key={en} className="card p-5">
              <div className="mb-3 flex items-center gap-3"><span className="grid size-9 place-items-center rounded-full bg-emerald-deep font-bold text-white">{i + 1}</span><Icon className="size-6 text-gold" aria-hidden /></div>
              <h3 className="font-bold">{lang === 'ur' ? ur : en}</h3>
              <p className="mt-1 text-sm text-muted">{d[lang]}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Transparent impact */}
      <section aria-labelledby="impact" className="card overflow-hidden">
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 id="impact" className="text-2xl font-extrabold text-emerald-deep">{lang === 'ur' ? 'شفاف اثرات' : 'Transparent impact'}</h2>
            <p className="mt-2 text-muted">{lang === 'ur' ? 'ہم صرف وہی دکھاتے ہیں جو ناپا گیا ہو۔ کوئی فرضی اعداد و شمار نہیں۔' : 'We only show what has actually been measured. No invented user counts or savings.'}</p>
            <p className="mt-3 text-sm font-semibold text-gold">{lang === 'ur' ? 'بنیادی پیمانہ: درخواست کے اگلے درست قدم تک پہنچنے کا وقت' : 'Primary metric: time to identify the next correct action on a welfare application'}</p>
            <a href="#/impact" className="mt-4 inline-flex min-h-11 items-center gap-1 font-semibold text-emerald-deep underline">{t('impact')} <ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></a>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { v: s.metrics.assessments, l: lang === 'ur' ? 'جانچ (اس آلے پر)' : 'Assessments (this device)' },
              { v: s.metrics.documents, l: lang === 'ur' ? 'کاغذات کا تجزیہ' : 'Documents analysed' },
              { v: s.metrics.plans, l: lang === 'ur' ? 'حل کے منصوبے' : 'Action plans' },
              { v: imp.reductionLabel, l: lang === 'ur' ? 'وقت میں کمی (ٹیسٹ شدہ)' : 'Time reduction (tested)' },
            ].map((m) => (
              <div key={m.l} className="rounded-2xl bg-paper p-4">
                <div className="text-2xl font-extrabold text-emerald-deep" dir="ltr">{m.v}</div>
                <div className="mt-1 text-xs font-semibold text-muted">{m.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-emerald-deep p-8 text-white sm:p-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold">{lang === 'ur' ? 'ججز کے لیے: تین تیار مناظر' : 'For judges: three ready-made scenarios'}</h2>
            <p className="mt-2 max-w-xl text-white/80">{lang === 'ur' ? 'مصنوعی نمونوں سے اصل اے آئی پائپ لائن آزمائیں — یا اپنا متن اور تصویر دیں۔' : 'Run the real AI pipeline on synthetic samples — or enter your own text and photos.'}</p>
            <p className="mt-2 text-sm text-white/70" dir="ltr">AI status: {ai === undefined ? 'checking…' : ai ? `connected (${ai.provider})` : 'not configured — rule-based fallback, clearly labelled'}</p>
          </div>
          <Button variant="gold" size="lg" onClick={() => go('/demo')} icon={<PlayCircle className="size-5" />}>{t('demo')}</Button>
        </div>
      </section>
    </div>
  );
}
