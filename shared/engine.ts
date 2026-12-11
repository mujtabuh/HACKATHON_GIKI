// Deterministic engine: retrieval, eligibility, readiness and follow-up questions.
// No AI here – the same code runs on the server and in the browser (offline).
import raw from './programmes.json';
import type {
  Bi, CitizenProfile, ConditionResult, HardCondition, Programme, ProgrammeAssessment,
  ProfileField, Question, Rule,
} from './types';

export const PROGRAMMES = raw as unknown as Programme[];
export const getProgramme = (id: string) => PROGRAMMES.find((p) => p.id === id);

/** Evaluate one rule. Returns null when the field is unknown. */
export function evalRule(rule: Rule, profile: CitizenProfile): boolean | null {
  const v = profile[rule.field] as unknown;
  if (Array.isArray(v)) {
    if (rule.op === 'truthy') return v.length > 0 ? true : null;
    if (rule.op === 'in') return v.length === 0 ? null : (rule.value as unknown[]).some((x) => v.includes(x));
    return null;
  }
  if (v === null || v === undefined || v === '') return null;
  switch (rule.op) {
    case 'eq': return v === rule.value;
    case 'in': return (rule.value as unknown[]).includes(v);
    case 'truthy': return Boolean(v);
    case 'gte': return typeof v === 'number' && v >= (rule.value as number);
    case 'lte': return typeof v === 'number' && v <= (rule.value as number);
  }
}

function evalCondition(c: HardCondition, p: CitizenProfile): ConditionResult['result'] {
  if (c.rule) {
    const r = evalRule(c.rule, p);
    return r === null ? 'unknown' : r ? 'met' : 'not_met';
  }
  if (c.anyOf) {
    const rs = c.anyOf.map((r) => evalRule(r, p));
    if (rs.some((r) => r === true)) return 'met';
    if (rs.every((r) => r === false)) return 'not_met';
    return 'unknown';
  }
  return 'unknown';
}

function conditionFields(c: HardCondition): ProfileField[] {
  return c.rule ? [c.rule.field] : (c.anyOf ?? []).map((r) => r.field);
}

const STOP = new Set(['the', 'and', 'hai', 'hain', 'mein', 'main', 'ki', 'ka', 'ke', 'ko', 'aur', 'meri', 'mera', 'mere', 'my', 'is', 'a']);

/** Keyword + profile-signal retrieval over the curated knowledge base. */
export function retrieveProgrammes(profile: CitizenProfile, text = ''): { programme: Programme; score: number }[] {
  const q = text.toLowerCase();
  const tokens = q.split(/[^\p{L}\p{N}-]+/u).filter((t) => t.length > 2 && !STOP.has(t));
  return PROGRAMMES.map((programme) => {
    let score = 0;
    for (const k of programme.keywords) {
      const kl = k.toLowerCase();
      if (kl.includes(' ') ? q.includes(kl) : tokens.includes(kl)) score += 2;
    }
    for (const t of profile.assistanceTypes) if (programme.category.includes(t)) score += 3;
    for (const s of programme.relevanceSignals) if (evalRule(s.rule, profile) === true) score += 2;
    if (programme.provinces !== 'all' && profile.province && !programme.provinces.includes(profile.province)) score -= 10;
    // Unverified records rank lower so verified guidance comes first.
    if (programme.verification.status === 'unverified_demo') score -= 1;
    return { programme, score };
  }).sort((a, b) => b.score - a.score);
}

const L = (en: string, ur: string): Bi => ({ en, ur });
const firstOpenStep = (programme: Programme, profile: CitizenProfile): Bi => {
  const step = programme.procedure.find((s) => !(s.skipWhen && evalRule(s.skipWhen, profile) === true)) ?? programme.procedure[0];
  return { en: step.en, ur: step.ur };
};

export function evaluateProgramme(programme: Programme, profile: CitizenProfile, relevance = 0): ProgrammeAssessment {
  const conditions: ConditionResult[] = programme.hardConditions.map((c) => ({
    id: c.id, label: c.label, result: evalCondition(c, profile), ifNotMet: c.ifNotMet,
  }));
  const missing = new Set<ProfileField>();
  programme.hardConditions.forEach((c, i) => {
    if (conditions[i].result === 'unknown') conditionFields(c).forEach((f) => {
      if (profile[f] === null) missing.add(f);
    });
  });
  const matchedSignals = programme.relevanceSignals.filter((s) => evalRule(s.rule, profile) === true).map((s) => s.label);

  let status: ProgrammeAssessment['status'];
  let explanation: Bi;
  let nextAction: Bi;
  const failed = conditions.find((c) => c.result === 'not_met');
  if (failed) {
    status = 'not_met';
    explanation = L(
      `Based on what you told us, this verified requirement is not met: "${failed.label.en}".`,
      `آپ کی دی گئی معلومات کے مطابق یہ تصدیق شدہ شرط پوری نہیں ہوتی: "${failed.label.ur}"۔`,
    );
    nextAction = failed.ifNotMet ?? L('If your situation changes, check again.', 'اگر آپ کے حالات بدلیں تو دوبارہ چیک کریں۔');
  } else if (conditions.some((c) => c.result === 'unknown')) {
    status = 'needs_info';
    const unknown = conditions.filter((c) => c.result === 'unknown');
    explanation = L(
      `We need a little more information to check: ${unknown.map((c) => c.label.en).join('; ')}.`,
      `جانچ کے لیے مزید معلومات درکار ہیں: ${unknown.map((c) => c.label.ur).join('؛ ')}۔`,
    );
    nextAction = L('Answer the follow-up questions, or skip them if you are unsure.', 'اگلے سوالات کے جواب دیں، یا اگر یقین نہیں تو چھوڑ دیں۔');
  } else if (programme.decision === 'official_registry') {
    status = 'official_verification_required';
    const isBenef = programme.id === 'bisp-kafaalat' && profile.bispStatus === 'beneficiary';
    explanation = isBenef
      ? L('You said you are already a Kafaalat beneficiary. Your continued status is decided by BISP.', 'آپ نے بتایا کہ آپ پہلے سے کفالت مستحق ہیں۔ آپ کی حیثیت کا فیصلہ بی آئی ایس پی کرتا ہے۔')
      : L(
        'The final decision for this programme is made by the responsible authority using official records. HaqAI cannot determine the result.',
        'اس پروگرام کا حتمی فیصلہ متعلقہ ادارہ سرکاری ریکارڈ کی بنیاد پر کرتا ہے۔ HaqAI نتیجہ طے نہیں کر سکتا۔',
      );
    if (profile.monthlyIncomePKR !== null && programme.id === 'bisp-kafaalat') {
      explanation = {
        en: explanation.en + ` Your reported income (Rs ${profile.monthlyIncomePKR.toLocaleString('en-US')}/month) is not used as a cut-off: BISP uses a PMT score, not income alone.`,
        ur: explanation.ur + ` آپ کی بتائی گئی آمدنی (${profile.monthlyIncomePKR.toLocaleString('en-US')} روپے ماہانہ) حد کے طور پر استعمال نہیں ہوتی: بی آئی ایس پی صرف آمدنی نہیں بلکہ پی ایم ٹی اسکور دیکھتا ہے۔`,
      };
    }
    nextAction = firstOpenStep(programme, profile);
  } else {
    status = 'potentially_eligible';
    explanation = L(
      `All verified requirements we can check are met: ${conditions.map((c) => c.label.en).join('; ')}. Approval is not guaranteed — official checks still apply.`,
      `جن تصدیق شدہ شرائط کی ہم جانچ کر سکتے ہیں وہ سب پوری ہیں: ${conditions.map((c) => c.label.ur).join('؛ ')}۔ منظوری کی ضمانت نہیں — سرکاری جانچ باقی ہے۔`,
    );
    nextAction = firstOpenStep(programme, profile);
  }
  if (matchedSignals.length && status !== 'not_met') {
    explanation = {
      en: explanation.en + ` Relevant circumstances: ${matchedSignals.map((s) => s.en).join(', ')}.`,
      ur: explanation.ur + ` متعلقہ حالات: ${matchedSignals.map((s) => s.ur).join('، ')}۔`,
    };
  }
  return { programmeId: programme.id, status, relevance, conditions, missingFields: [...missing], matchedSignals, explanation, nextAction };
}

const STATUS_ORDER = { potentially_eligible: 0, official_verification_required: 1, needs_info: 2, not_met: 3 };

/** Full deterministic assessment: retrieve → evaluate → rank. */
export function assess(profile: CitizenProfile, text = '', limit = 5): ProgrammeAssessment[] {
  const ranked = retrieveProgrammes(profile, text);
  const relevant = ranked.filter((r) => r.score > 0);
  const pool = (relevant.length ? relevant : ranked.slice(0, 3)).slice(0, limit);
  return pool
    .map((r) => evaluateProgramme(r.programme, profile, r.score))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.relevance - a.relevance);
}

// ---------- Follow-up questions (one at a time, always skippable) ----------
const YES = L('Yes', 'جی ہاں');
const NO = L('No', 'نہیں');
export const QUESTION_BANK: Question[] = [
  { field: 'bispStatus', text: L('Is anyone in your household already receiving BISP / Benazir Kafaalat money?', 'کیا آپ کے گھر میں کسی کو پہلے سے بی آئی ایس پی / بینظیر کفالت کی رقم مل رہی ہے؟'),
    options: [
      { value: 'beneficiary', label: L('Yes, we receive it', 'جی ہاں، ملتی ہے') },
      { value: 'registered_not_beneficiary', label: L('Surveyed, but not selected', 'سروے ہوا مگر منتخب نہیں ہوئے') },
      { value: 'not_registered', label: L('Never registered', 'کبھی رجسٹر نہیں ہوئے') },
    ] },
  { field: 'hasSchoolAgeChildren', text: L('Do you have children between 4 and 22 years old?', 'کیا آپ کے 4 سے 22 سال کے بچے ہیں؟'),
    options: [{ value: true, label: YES }, { value: false, label: NO }] },
  { field: 'childrenInSchool', text: L('Are these children admitted to a school or college?', 'کیا یہ بچے کسی اسکول یا کالج میں داخل ہیں؟'),
    options: [{ value: true, label: YES }, { value: false, label: NO }] },
  { field: 'isPregnantOrLactating', text: L('Is any woman in the household pregnant or breastfeeding?', 'کیا گھر میں کوئی خاتون حاملہ ہے یا بچے کو دودھ پلا رہی ہے؟'),
    options: [{ value: true, label: YES }, { value: false, label: NO }] },
  { field: 'hasChildUnder2', text: L('Is there a child under 2 years old in the household?', 'کیا گھر میں دو سال سے کم عمر بچہ ہے؟'),
    options: [{ value: true, label: YES }, { value: false, label: NO }] },
  { field: 'isStudent', text: L('Are you (or the person you are asking for) a student?', 'کیا آپ (یا جن کے لیے پوچھ رہے ہیں) طالب علم ہیں؟'),
    options: [{ value: true, label: YES }, { value: false, label: NO }] },
  { field: 'hasCNIC', text: L('Do you have a valid (not expired) CNIC?', 'کیا آپ کے پاس کارآمد (میعاد ختم نہ ہوا) شناختی کارڈ ہے؟'),
    options: [{ value: true, label: YES }, { value: false, label: NO }] },
  { field: 'province', text: L('Which province or region do you live in?', 'آپ کس صوبے یا علاقے میں رہتے ہیں؟'),
    options: [
      { value: 'punjab', label: L('Punjab', 'پنجاب') }, { value: 'sindh', label: L('Sindh', 'سندھ') },
      { value: 'kp', label: L('Khyber Pakhtunkhwa', 'خیبر پختونخوا') }, { value: 'balochistan', label: L('Balochistan', 'بلوچستان') },
      { value: 'ict', label: L('Islamabad', 'اسلام آباد') }, { value: 'gb', label: L('Gilgit-Baltistan', 'گلگت بلتستان') },
      { value: 'ajk', label: L('Azad Kashmir', 'آزاد کشمیر') },
    ] },
  { field: 'hasDisabilityInHousehold', text: L('Is there a person with a disability in your household?', 'کیا آپ کے گھر میں کوئی معذور فرد ہے؟'),
    options: [{ value: true, label: YES }, { value: false, label: NO }] },
];

/** Pick the single most useful next question for the top results; skip fields already asked. */
export function nextQuestion(profile: CitizenProfile, results: ProgrammeAssessment[], asked: ProfileField[]): Question | null {
  const wanted: ProfileField[] = [];
  for (const r of results) for (const f of r.missingFields) if (!wanted.includes(f)) wanted.push(f);
  // Always-useful fields for readiness, asked after eligibility-critical ones.
  for (const f of ['hasCNIC', 'province'] as ProfileField[]) if (!wanted.includes(f)) wanted.push(f);
  for (const f of wanted) {
    if (asked.includes(f)) continue;
    if (profile[f] !== null) continue;
    // Only ask about children in school if there are school-age children.
    if (f === 'childrenInSchool' && profile.hasSchoolAgeChildren === false) continue;
    const q = QUESTION_BANK.find((x) => x.field === f);
    if (q) return q;
  }
  return null;
}

// ---------- Readiness ----------
export interface ReadinessItem { id: string; label: Bi; kind: string; done: boolean; auto: boolean }
export function readiness(programme: Programme, profile: CitizenProfile, manual: Record<string, boolean> = {}) {
  const items: ReadinessItem[] = programme.checklist.map((c) => {
    const auto = c.id === 'identified' ? true : c.autoWhen ? evalRule(c.autoWhen, profile) === true : false;
    const done = c.id in manual ? manual[c.id] : auto;
    return { id: c.id, label: c.label, kind: c.kind, done, auto };
  });
  const completed = items.filter((i) => i.done).length;
  // Readiness = confirmed completed checklist items / total applicable items × 100
  const score = items.length ? Math.round((completed / items.length) * 100) : 0;
  return { items, completed, total: items.length, score };
}

export const STATUS_LABEL: Record<ProgrammeAssessment['status'], Bi> = {
  potentially_eligible: L('Potentially eligible', 'ممکنہ طور پر اہل'),
  needs_info: L('Additional information required', 'مزید معلومات درکار'),
  not_met: L('Does not meet a verified requirement', 'ایک تصدیق شدہ شرط پوری نہیں'),
  official_verification_required: L('Official verification required', 'سرکاری تصدیق درکار'),
};
