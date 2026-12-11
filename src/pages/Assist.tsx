import { useEffect, useRef, useState } from 'react';
import { HandCoins, Send, Sparkles, RotateCcw, User } from 'lucide-react';
import { assess, getProgramme, nextQuestion } from '../../shared/engine';
import { ruleExtractProfile } from '../../shared/ruleExtract';
import { mergeProfile } from '../../shared/schemas';
import { DEMO_TEXTS } from '../../shared/samples';
import { EMPTY_PROFILE, type CitizenProfile, type Meta, type ProfileField, type Question } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { recordTiming, setState, useStore } from '../lib/store';
import { tr, useLang, useT } from '../i18n';
import { Button, Card, EngineBadge, ErrorBox, ListenButton, Loading, MicButton, PageTitle } from '../components/ui';
import { ProgrammeCard } from '../components/ProgrammeCard';

const FIELD_LABEL: Partial<Record<ProfileField, { en: string; ur: string }>> = {
  monthlyIncomePKR: { en: 'Monthly income', ur: 'ماہانہ آمدنی' }, province: { en: 'Province', ur: 'صوبہ' }, district: { en: 'District', ur: 'ضلع' },
  householdSize: { en: 'Household size', ur: 'گھر کے افراد' }, childrenCount: { en: 'Children', ur: 'بچے' }, hasSchoolAgeChildren: { en: 'Children aged 4–22', ur: '4–22 سال کے بچے' },
  childrenInSchool: { en: 'Children in school', ur: 'بچے اسکول میں' }, gender: { en: 'Gender', ur: 'جنس' }, maritalStatus: { en: 'Marital status', ur: 'ازدواجی حیثیت' },
  age: { en: 'Age', ur: 'عمر' }, employment: { en: 'Work', ur: 'روزگار' }, housing: { en: 'Housing', ur: 'رہائش' }, isPregnantOrLactating: { en: 'Pregnant / breastfeeding', ur: 'حاملہ / دودھ پلانے والی' },
  hasChildUnder2: { en: 'Child under 2', ur: 'دو سال سے کم بچہ' }, hasDisabilityInHousehold: { en: 'Disability in household', ur: 'گھر میں معذوری' }, isStudent: { en: 'Student', ur: 'طالب علم' },
  bispStatus: { en: 'BISP status', ur: 'بی آئی ایس پی حیثیت' }, hasCNIC: { en: 'Valid CNIC', ur: 'کارآمد شناختی کارڈ' }, medicalNeed: { en: 'Medical need', ur: 'علاج کی ضرورت' },
};
const VALUE_UR: Record<string, string> = {
  punjab: 'پنجاب', sindh: 'سندھ', kp: 'خیبر پختونخوا', balochistan: 'بلوچستان', ict: 'اسلام آباد', gb: 'گلگت بلتستان', ajk: 'آزاد کشمیر',
  female: 'خاتون', male: 'مرد', transgender: 'خواجہ سرا', married: 'شادی شدہ', widowed: 'بیوہ', divorced: 'طلاق یافتہ', single: 'غیر شادی شدہ',
  daily_wage: 'دیہاڑی دار', unemployed: 'بے روزگار', informal: 'غیر رسمی کام', salaried: 'تنخواہ دار', government: 'سرکاری ملازم', self_employed: 'اپنا کام', farmer: 'کسان',
  rented: 'کرائے کا گھر', owned: 'اپنا گھر', family: 'خاندانی گھر', homeless: 'بے گھر',
  beneficiary: 'کفالت مستحق', registered_not_beneficiary: 'سروے شدہ، منتخب نہیں', not_registered: 'رجسٹرڈ نہیں',
  cash: 'مالی امداد', education: 'تعلیم', health: 'صحت', nutrition: 'غذائیت', medical: 'علاج', general: 'عمومی',
};
const fmt = (k: ProfileField, v: unknown, lang: 'en' | 'ur') => {
  if (lang === 'ur' && typeof v === 'string' && VALUE_UR[v]) return VALUE_UR[v];
  if (lang === 'ur' && Array.isArray(v)) return v.map((x) => VALUE_UR[x] ?? x).join('، ');
  if (typeof v === 'boolean') return v ? (lang === 'ur' ? 'ہاں' : 'Yes') : (lang === 'ur' ? 'نہیں' : 'No');
  if (k === 'monthlyIncomePKR' && typeof v === 'number') return `Rs ${v.toLocaleString('en-US')}`;
  if (Array.isArray(v)) return v.join(', ');
  return String(v).replace(/_/g, ' ');
};

export default function Assist({ params }: { params: URLSearchParams }) {
  const lang = useLang();
  const t = useT();
  const profile = useStore((s) => s.profile);
  const last = useStore((s) => s.lastAssessment);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [asked, setAsked] = useState<ProfileField[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const [explain, setExplain] = useState<{ text: { en: string; ur: string }; meta: Meta } | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [numInput, setNumInput] = useState('');
  const resultsRef = useRef<HTMLDivElement>(null);
  const results = last?.results ?? [];
  const contextText = last?.text ?? '';

  const run = async (input: string) => {
    if (!input.trim()) { setError(lang === 'ur' ? 'براہِ کرم پہلے اپنی صورتحال بتائیں۔' : 'Please describe your situation first.'); return; }
    setLoading(true); setError(null); setExplain(null);
    const start = performance.now();
    try {
      // A new description starts a new profile; follow-up answers refine it.
      const r = await api.assess(input, EMPTY_PROFILE, []);
      setState((s) => ({ ...s, profile: r.profile, lastAssessment: { text: input, results: r.results, at: Date.now() } }));
      setMeta(r.meta); setAsked([]); setQuestion(r.question);
      recordTiming('assess', performance.now() - start, r.meta.engine);
    } catch (e) {
      // Offline / server unreachable: run the same deterministic engine locally, clearly labelled.
      if (e instanceof ApiError && (e.code === 'offline' || e.code === 'network')) {
        const ex = ruleExtractProfile(input);
        const p = mergeProfile(EMPTY_PROFILE, ex.profile);
        const res = assess(p, input);
        setState((s) => ({ ...s, profile: p, lastAssessment: { text: input, results: res, at: Date.now() } }));
        setMeta({ engine: 'rules', ms: Math.round(performance.now() - start), notice: 'Server not reachable — analysed on this device with rule-based matching (no AI).' });
        setAsked([]); setQuestion(nextQuestion(p, res, []));
      } else setError((e as Error).message);
    } finally { setLoading(false); }
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  // Follow-up answers are applied with the deterministic engine in the browser (works offline, no AI call).
  const answer = (field: ProfileField, value: unknown) => {
    const nextAsked = [...asked, field];
    const p: CitizenProfile = value === undefined ? profile : { ...profile, [field]: value };
    const res = assess(p, contextText);
    setState((s) => ({ ...s, profile: p, lastAssessment: { text: contextText, results: res, at: Date.now() } }));
    setAsked(nextAsked); setQuestion(nextQuestion(p, res, nextAsked)); setNumInput(''); setExplain(null);
  };

  const doExplain = async () => {
    setExplaining(true);
    try { const r = await api.explain(profile, contextText); setExplain({ text: r.explanation, meta: r.meta }); }
    catch (e) { setError((e as Error).message); }
    finally { setExplaining(false); }
  };

  useEffect(() => {
    const pre = sessionStorage.getItem('haqai:prefill');
    const demo = params.get('demo') === '1' ? DEMO_TEXTS.discovery : null;
    const initial = demo ?? pre;
    if (initial) {
      sessionStorage.removeItem('haqai:prefill');
      setText(initial);
      if (demo || params.get('auto') === '1') run(initial);
    } else if (last && !question) setQuestion(nextQuestion(profile, last.results, asked));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const known = (Object.keys(FIELD_LABEL) as ProfileField[]).filter((k) => { const v = profile[k]; return v !== null && !(Array.isArray(v) && v.length === 0); });
  const unknown = (Object.keys(FIELD_LABEL) as ProfileField[]).filter((k) => !known.includes(k)).slice(0, 8);
  const examples = [
    'Meri mahana amadni 25 hazaar hai, mere teen bachay hain aur main kiraye ke ghar mein rehti hoon.',
    'میں بیوہ ہوں، دیہاڑی پر کام کرتی ہوں اور میرے دو بچے اسکول جاتے ہیں۔',
    'I am pregnant, we already receive BISP Kafaalat and live in Sindh.',
  ];

  return (
    <div className="space-y-6">
      <PageTitle title={t('find')} sub={lang === 'ur' ? 'اپنے حالات بتائیں — ہم صرف تصدیق شدہ سرکاری شرائط کے مطابق جانچ کرتے ہیں۔' : 'Tell us about your situation — we only check against verified official criteria.'} icon={<HandCoins className="size-7" />} />

      <Card>
        <label htmlFor="situation" className="mb-2 block text-lg font-bold">{t('describe')}</label>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <textarea id="situation" value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={2000}
            placeholder={t('describeHint')} className="min-h-32 w-full flex-1 rounded-2xl border border-emerald-deep/20 bg-paper p-4 text-lg outline-none focus:border-emerald-deep" />
          <MicButton onText={(txt) => setText(txt)} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {examples.map((ex) => (
            <button key={ex} onClick={() => setText(ex)} className="min-h-11 rounded-full border border-emerald-deep/15 bg-white px-3 py-1 text-start text-sm text-muted hover:border-emerald-deep/40 hover:text-emerald-deep">{ex.slice(0, 48)}…</button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button size="lg" onClick={() => run(text)} loading={loading} icon={<Send className="size-5 rtl:rotate-180" />}>{t('check')}</Button>
          {last && <Button variant="ghost" onClick={() => { setState((s) => ({ ...s, profile: EMPTY_PROFILE, lastAssessment: null })); setText(''); setQuestion(null); setMeta(null); setExplain(null); }} icon={<RotateCcw className="size-4" />}>{t('startOver')}</Button>}
        </div>
      </Card>

      {loading && <Loading label={lang === 'ur' ? 'آپ کی بات سمجھی جا رہی ہے…' : 'Understanding your situation…'} />}
      {error && <ErrorBox message={error} onRetry={() => run(text)} />}

      {last && !loading && (
        <div ref={resultsRef} className="space-y-6">
            {question && (
              <Card className="border-2 border-gold/50 fade-up mx-auto max-w-2xl" aria-live="polite">
                <p className="text-sm font-semibold text-gold">{t('oneQuestion')}</p>
                <h3 className="mt-1 text-xl font-bold">{tr(question.text, lang)}</h3>
                <div className="mt-4 grid gap-2">
                  {question.options.map((o) => (
                    <Button key={String(o.value)} variant="secondary" size="lg" className="justify-start" onClick={() => answer(question.field, o.value)}>{tr(o.label, lang)}</Button>
                  ))}
                  {question.allowNumber && (
                    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = Number(numInput); if (numInput && !isNaN(n)) answer(question.field, n); }}>
                      <input inputMode="numeric" value={numInput} onChange={(e) => setNumInput(e.target.value)} aria-label={tr(question.text, lang)} className="min-h-12 flex-1 rounded-xl border border-emerald-deep/20 px-3" />
                      <Button type="submit">OK</Button>
                    </form>
                  )}
                  <Button variant="ghost" onClick={() => answer(question.field, undefined)}>{t('skip')}</Button>
                </div>
              </Card>
            )}
        <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
          <div className="space-y-4">
            <Card>
              <h2 className="mb-1 flex items-center gap-2 text-lg font-bold"><User className="size-5 text-gold" aria-hidden />{t('understood')}</h2>
              <EngineBadge meta={meta} />
              <dl className="mt-3 grid grid-cols-1 gap-2">
                {known.map((k) => (
                  <div key={k} className="flex justify-between gap-2 rounded-xl bg-emerald-soft/70 px-3 py-2">
                    <dt className="text-sm text-muted">{tr(FIELD_LABEL[k], lang)}</dt><dd className="font-semibold" dir="auto">{fmt(k, profile[k], lang)}</dd>
                  </div>
                ))}
              </dl>
              {unknown.length > 0 && <p className="mt-3 text-sm text-muted"><strong>{t('notKnown')}:</strong> {unknown.map((k) => tr(FIELD_LABEL[k], lang)).join(lang === 'ur' ? '، ' : ', ')}</p>}
            </Card>

          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-extrabold text-emerald-deep">{t('results')}</h2>
              <Button variant="gold" onClick={doExplain} loading={explaining} icon={<Sparkles className="size-5" />}>{t('explainSimply')}</Button>
            </div>
            <p className="rounded-xl bg-paper-2 px-4 py-2 text-sm font-semibold">{t('noGuarantee')}</p>
            {explain && (
              <Card className="border-2 border-gold/40 fade-up">
                <div className="flex flex-wrap items-start justify-between gap-3"><p className="flex-1 text-lg">{tr(explain.text, lang)}</p><ListenButton text={explain.text} /></div>
                <div className="mt-2"><EngineBadge meta={explain.meta} /></div>
              </Card>
            )}
            {results.length === 0 && <Card>{lang === 'ur' ? 'کوئی پروگرام نہیں ملا۔ مزید تفصیل بتائیں۔' : 'No programme matched. Please add more detail.'}</Card>}
            {results.map((a, i) => { const p = getProgramme(a.programmeId); return p ? <ProgrammeCard key={a.programmeId} programme={p} assessment={a} profile={profile} defaultOpen={i === 0} /> : null; })}
          </div>
        </div>
        </div>
      )}
    </div>
  );
}
