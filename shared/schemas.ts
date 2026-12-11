// Zod schemas that validate every AI response before it is used.
// Lenient per-field: a malformed field becomes null/empty instead of failing the whole response.
import { z } from 'zod';
import { ASSISTANCE_TYPES, EMPTY_PROFILE, PROVINCES, type CitizenProfile } from './types';

const nNum = z.preprocess((v) => (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v.replace(/,/g, ''))) ? Number(v.replace(/,/g, '')) : v),
  z.number().finite().nonnegative().nullable()).catch(null);
const nBool = z.boolean().nullable().catch(null);
const nStr = z.string().trim().max(300).nullable().catch(null);
// Models often return "Sindh", "daily wager", "Khyber Pakhtunkhwa": normalise before strict enum checks.
const SYNONYMS: Record<string, string> = {
  khyber_pakhtunkhwa: 'kp', kpk: 'kp', khyber: 'kp', islamabad: 'ict', islamabad_capital_territory: 'ict', gilgit_baltistan: 'gb', gilgit: 'gb',
  azad_kashmir: 'ajk', azad_jammu_and_kashmir: 'ajk', azad_jammu_kashmir: 'ajk', ak: 'ajk',
  daily_wager: 'daily_wage', daily_wages: 'daily_wage', labourer: 'daily_wage', laborer: 'daily_wage', labour: 'daily_wage', unemployed_: 'unemployed',
  self_employed_: 'self_employed', government_employee: 'government', govt: 'government', farming: 'farmer', agriculture: 'farmer', domestic_worker: 'informal',
  rent: 'rented', renting: 'rented', rental: 'rented', own: 'owned', own_house: 'owned', widow: 'widowed', divorcee: 'divorced', unmarried: 'single',
  woman: 'female', women: 'female', f: 'female', man: 'male', m: 'male', khwaja_sira: 'transgender',
  kafaalat_beneficiary: 'beneficiary', bisp_beneficiary: 'beneficiary', registered: 'registered_not_beneficiary', unregistered: 'not_registered',
};
const normEnum = (v: unknown) => {
  if (typeof v !== 'string') return v;
  const k = v.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return SYNONYMS[k] ?? k;
};
const nEnum = <T extends readonly [string, ...string[]]>(vals: T) => z.preprocess(normEnum, z.enum(vals).nullable()).catch(null);
const strArr = (max = 12) => z.array(z.string().trim().max(400)).max(max).catch([]);

export const ProfileSchema = z.object({
  monthlyIncomePKR: nNum,
  province: nEnum(PROVINCES),
  district: nStr,
  householdSize: nNum,
  childrenCount: nNum,
  hasSchoolAgeChildren: nBool,
  childrenInSchool: nBool,
  gender: nEnum(['female', 'male', 'transgender'] as const),
  maritalStatus: nEnum(['married', 'widowed', 'divorced', 'single'] as const),
  age: nNum,
  employment: nEnum(['daily_wage', 'unemployed', 'informal', 'salaried', 'government', 'self_employed', 'farmer'] as const),
  housing: nEnum(['rented', 'owned', 'family', 'homeless'] as const),
  isPregnantOrLactating: nBool,
  hasChildUnder2: nBool,
  hasDisabilityInHousehold: nBool,
  isStudent: nBool,
  educationLevel: nStr,
  bispStatus: nEnum(['beneficiary', 'registered_not_beneficiary', 'not_registered'] as const),
  hasCNIC: nBool,
  medicalNeed: nBool,
  assistanceTypes: z.preprocess((v) => (typeof v === 'string' ? [v] : v), z.array(z.preprocess(normEnum, z.enum(ASSISTANCE_TYPES).catch('general'))).max(6)).catch([]),
  circumstances: strArr(8),
}).partial();

// If the model returns a flat object (profile fields at the top level), treat the root as the profile.
export const ExtractionSchema = z.preprocess(
  (v) => (v && typeof v === 'object' && !('profile' in v) ? { ...(v as object), profile: v } : v),
  z.object({
    language: z.preprocess(normEnum, z.enum(['en', 'ur', 'roman_ur', 'mixed'])).catch('mixed'),
    intent: z.preprocess(normEnum, z.enum(['find_assistance', 'understand_document', 'resolve_problem', 'other'])).catch('find_assistance'),
    profile: ProfileSchema.catch({}),
    missingInformation: strArr(10),
  }),
);

/** Merge newly-extracted fields into an existing profile. Unknown (null) never overwrites known. */
export function mergeProfile(base: CitizenProfile, update: Partial<CitizenProfile>): CitizenProfile {
  const out: CitizenProfile = { ...EMPTY_PROFILE, ...base };
  for (const [k, v] of Object.entries(update) as [keyof CitizenProfile, unknown][]) {
    if (v === null || v === undefined) continue;
    if (Array.isArray(v)) {
      const prev = (out[k] as unknown[]) ?? [];
      (out as unknown as Record<string, unknown>)[k] = [...new Set([...prev, ...v])];
    } else (out as unknown as Record<string, unknown>)[k] = v;
  }
  return out;
}

const bi = z.object({ en: z.string().max(1200).catch(''), ur: z.string().max(1200).catch('') });
const biArr = (max = 10) => z.array(bi).max(max).catch([]);

const docSummary = z.object({
  whatIsIt: z.string().max(800).catch(''),
  meaning: z.string().max(1200).catch(''),
  deadline: z.string().max(400).catch(''),
  nextSteps: strArr(8),
  missing: strArr(8),
});

export const DocumentSchema = z.object({
  legible: z.boolean().catch(true),
  legibilityIssue: nStr,
  documentType: nStr,
  issuer: nStr,
  programmeId: nStr,
  status: z.enum(['approved', 'rejected', 'pending', 'action_required', 'informational', 'unknown']).catch('unknown'),
  referenceNumber: nStr,
  dates: z.array(z.object({ label: z.string().max(200).catch(''), date: z.string().max(80).catch('') })).max(10).catch([]),
  deadline: z.object({ label: z.string().max(200).catch(''), date: z.string().max(80).catch('') }).nullable().catch(null),
  rejectionReasonVerbatim: nStr,
  requestedDocuments: strArr(10),
  requiredAction: nStr,
  keyQuotes: strArr(8),
  uncertainties: strArr(8),
  injectionDetected: z.boolean().catch(false),
  summary: z.object({ en: docSummary, ur: docSummary }),
});
export type DocumentAnalysis = z.infer<typeof DocumentSchema>;

export const ResolveSchema = z.object({
  issueSummary: bi,
  programmeId: nStr,
  confirmed: z.array(z.object({ en: z.string().max(600).catch(''), ur: z.string().max(600).catch(''), source: z.enum(['document', 'user']).catch('user') })).max(8).catch([]),
  possible: z.array(z.object({ en: z.string().max(600).catch(''), ur: z.string().max(600).catch(''), barrierId: nStr })).max(8).catch([]),
  clarifyingQuestions: biArr(5),
  missingDocuments: biArr(8),
  inconsistencies: biArr(6),
  steps: z.array(z.object({ en: z.string().max(600).catch(''), ur: z.string().max(600).catch(''), barrierId: nStr })).min(1).max(10),
  whereToVerify: bi,
  grievance: z.object({ en: z.string().max(4000).catch(''), ur: z.string().max(4000).catch('') }),
});
export type ResolvePlan = z.infer<typeof ResolveSchema>;

export const ExplainSchema = z.object({ en: z.string().max(2000), ur: z.string().max(2000) });
