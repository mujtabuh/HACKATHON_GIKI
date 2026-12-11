// Shared types used by both the server pipeline and the browser (offline engine).

export type Lang = 'en' | 'ur';
export type Bi = { en: string; ur: string };

export const PROVINCES = ['punjab', 'sindh', 'kp', 'balochistan', 'ict', 'gb', 'ajk'] as const;
export type Province = (typeof PROVINCES)[number];

export const ASSISTANCE_TYPES = ['cash', 'education', 'health', 'nutrition', 'medical', 'general'] as const;
export type AssistanceType = (typeof ASSISTANCE_TYPES)[number];

/** Structured citizen profile. `null` always means "unknown" – never guessed. */
export interface CitizenProfile {
  monthlyIncomePKR: number | null;
  province: Province | null;
  district: string | null;
  householdSize: number | null;
  childrenCount: number | null;
  hasSchoolAgeChildren: boolean | null; // children aged 4–22
  childrenInSchool: boolean | null;
  gender: 'female' | 'male' | 'transgender' | null;
  maritalStatus: 'married' | 'widowed' | 'divorced' | 'single' | null;
  age: number | null;
  employment: 'daily_wage' | 'unemployed' | 'informal' | 'salaried' | 'government' | 'self_employed' | 'farmer' | null;
  housing: 'rented' | 'owned' | 'family' | 'homeless' | null;
  isPregnantOrLactating: boolean | null;
  hasChildUnder2: boolean | null;
  hasDisabilityInHousehold: boolean | null;
  isStudent: boolean | null;
  educationLevel: string | null;
  bispStatus: 'beneficiary' | 'registered_not_beneficiary' | 'not_registered' | null;
  hasCNIC: boolean | null;
  medicalNeed: boolean | null;
  assistanceTypes: AssistanceType[];
  circumstances: string[];
}

export const EMPTY_PROFILE: CitizenProfile = {
  monthlyIncomePKR: null,
  province: null,
  district: null,
  householdSize: null,
  childrenCount: null,
  hasSchoolAgeChildren: null,
  childrenInSchool: null,
  gender: null,
  maritalStatus: null,
  age: null,
  employment: null,
  housing: null,
  isPregnantOrLactating: null,
  hasChildUnder2: null,
  hasDisabilityInHousehold: null,
  isStudent: null,
  educationLevel: null,
  bispStatus: null,
  hasCNIC: null,
  medicalNeed: null,
  assistanceTypes: [],
  circumstances: [],
};

export type ProfileField = keyof CitizenProfile;

export type RuleOp = 'eq' | 'in' | 'truthy' | 'gte' | 'lte';
export interface Rule {
  field: ProfileField;
  op: RuleOp;
  value?: unknown;
}
/** A hard, officially-stated condition. `anyOf` = satisfied if any sub-rule passes. */
export interface HardCondition {
  id: string;
  label: Bi;
  rule?: Rule;
  anyOf?: Rule[];
  /** What to tell the user if the condition is not met. */
  ifNotMet?: Bi;
}

export interface ChecklistItem {
  id: string;
  kind: 'document' | 'step' | 'info' | 'verification';
  label: Bi;
  /** Auto-mark complete when this profile rule holds. */
  autoWhen?: Rule;
}

export interface Barrier {
  id: string;
  keywords: string[];
  title: Bi;
  explanation: Bi;
  steps: Bi[];
}

export interface Programme {
  id: string;
  name: Bi;
  shortName: string;
  category: AssistanceType[];
  description: Bi;
  provinces: Province[] | 'all';
  beneficiaries: Bi;
  keywords: string[];
  hardConditions: HardCondition[];
  officialVerification: Bi[];
  /** Signals that make the programme more relevant – NEVER used to decide eligibility. */
  relevanceSignals: { label: Bi; rule: Rule }[];
  decision: 'official_registry' | 'rules_then_official';
  documents: Bi[];
  /** `skipWhen`: the step is already done for this profile, so it is not suggested as the next action. */
  procedure: (Bi & { skipWhen?: Rule })[];
  benefitNote?: Bi;
  checklist: ChecklistItem[];
  barriers: Barrier[];
  sources: { label: string; url: string }[];
  verification: {
    status: 'verified_official' | 'partially_verified' | 'unverified_demo';
    verifiedOn: string;
    note: Bi;
  };
}

export type EligibilityStatus =
  | 'potentially_eligible'
  | 'needs_info'
  | 'not_met'
  | 'official_verification_required';

export interface ConditionResult {
  id: string;
  label: Bi;
  result: 'met' | 'not_met' | 'unknown';
  ifNotMet?: Bi;
}

export interface ProgrammeAssessment {
  programmeId: string;
  status: EligibilityStatus;
  relevance: number;
  conditions: ConditionResult[];
  missingFields: ProfileField[];
  matchedSignals: Bi[];
  explanation: Bi;
  nextAction: Bi;
}

export interface Question {
  field: ProfileField;
  text: Bi;
  options: { value: unknown; label: Bi }[];
  allowNumber?: boolean;
}

export type Engine = 'gemini' | 'openai' | 'rules' | 'scripted';
export interface Meta {
  engine: Engine;
  model?: string;
  ms: number;
  notice?: string;
}
