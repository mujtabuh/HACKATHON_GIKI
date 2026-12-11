// Minimal automated checks for the deterministic engine and rule-based fallbacks (no network, no AI key needed).
import assert from 'node:assert/strict';
import { assess, getProgramme, nextQuestion, readiness, PROGRAMMES } from '../shared/engine';
import { ruleExtractProfile } from '../shared/ruleExtract';
import { mergeProfile, ExtractionSchema, DocumentSchema } from '../shared/schemas';
import { EMPTY_PROFILE } from '../shared/types';
import { SAMPLES } from '../shared/samples';
import { ruleAnalyzeDocument, generateResolutionPlan, scrubUnverified } from '../server/pipeline';

let n = 0;
const test = async (name: string, fn: () => void | Promise<void>) => { await fn(); n++; console.log('✓', name); };

await test('Roman Urdu extraction', () => {
  const { profile } = ruleExtractProfile('Meri mahana amadni 25 hazaar hai, mere teen bachay hain aur main kiraye ke ghar mein rehti hoon.');
  assert.equal(profile.monthlyIncomePKR, 25000);
  assert.equal(profile.childrenCount, 3);
  assert.equal(profile.housing, 'rented');
  assert.equal(profile.gender, 'female');
  assert.equal(profile.householdSize, null, 'household size must not be guessed');
});
await test('Urdu-script extraction', () => {
  const { profile } = ruleExtractProfile('میں بیوہ ہوں، دیہاڑی پر کام کرتی ہوں اور میرے دو بچے اسکول جاتے ہیں۔ کراچی');
  assert.equal(profile.maritalStatus, 'widowed');
  assert.equal(profile.employment, 'daily_wage');
  assert.equal(profile.childrenInSchool, true);
  assert.equal(profile.province, 'sindh');
});
await test('Knowledge base records are complete', () => {
  for (const p of PROGRAMMES) {
    assert.ok(p.sources.length && p.sources.every((s) => s.url.startsWith('https://')), p.id);
    assert.ok(p.verification.verifiedOn && p.checklist.length && p.documents.length, p.id);
  }
});
await test('Kafaalat is never decided by HaqAI (official registry)', () => {
  const r = assess(mergeProfile(EMPTY_PROFILE, { monthlyIncomePKR: 5000, assistanceTypes: ['cash'] }), 'paise madad');
  assert.equal(r.find((x) => x.programmeId === 'bisp-kafaalat')?.status, 'official_verification_required');
});
await test('Taleemi Wazaif: unknown → needs info → eligible → not met', () => {
  const base = mergeProfile(EMPTY_PROFILE, { hasSchoolAgeChildren: true, childrenInSchool: true, assistanceTypes: ['education'] });
  const st = (p: typeof base) => assess(p, 'school').find((x) => x.programmeId === 'bisp-taleemi-wazaif')!.status;
  assert.equal(st(base), 'needs_info');
  assert.equal(nextQuestion(base, assess(base, 'school'), [])?.field, 'bispStatus');
  assert.equal(st({ ...base, bispStatus: 'beneficiary' }), 'potentially_eligible');
  assert.equal(st({ ...base, bispStatus: 'not_registered' }), 'not_met');
});
await test('Readiness = completed / total × 100 and responds to manual ticks', () => {
  const p = getProgramme('bisp-kafaalat')!;
  const prof = mergeProfile(EMPTY_PROFILE, { hasCNIC: true });
  const a = readiness(p, prof);
  assert.equal(a.score, Math.round((a.completed / a.total) * 100));
  const b = readiness(p, prof, { '8171': true });
  assert.equal(b.completed, a.completed + 1);
});
await test('Malformed AI output is coerced, not trusted', () => {
  const r = ExtractionSchema.parse({ language: 'xx', intent: 'hack', profile: { monthlyIncomePKR: '25,000', province: 'mars', childrenCount: 'three' } });
  assert.equal(r.profile.monthlyIncomePKR, 25000);
  assert.equal(r.profile.province, null);
  assert.equal(r.profile.childrenCount, null);
  assert.equal(r.intent, 'find_assistance');
});
await test('Invented phone numbers and URLs are scrubbed', () => {
  const out = scrubUnverified({ s: 'Call 051-9246123 or 0800-26477, see https://fake-gov.pk/x and https://bisp.gov.pk/' });
  assert.ok(!out.s.includes('051-9246123') && out.s.includes('0800-26477'));
  assert.ok(!out.s.includes('fake-gov') && out.s.includes('https://bisp.gov.pk/'));
  assert.equal(scrubUnverified('Ref TW-2026-448190, ID KF-2026-310045').toString(), 'Ref TW-2026-448190, ID KF-2026-310045');
  assert.ok(!scrubUnverified('call +92 300 1234567').includes('1234567'));
});
await test('Rule-based document reading of synthetic rejection', () => {
  const a = DocumentSchema.parse(ruleAnalyzeDocument(SAMPLES[1].lines.join('\n')));
  assert.equal(a.status, 'rejected');
  assert.equal(a.referenceNumber, 'TW-ENR-2026-77215');
  assert.match(a.rejectionReasonVerbatim ?? '', /B-Form/);
  assert.equal(a.programmeId, 'bisp-taleemi-wazaif');
});
await test('HaqResolve fallback: confirmed vs possible, grounded steps, draft with placeholders', async () => {
  delete process.env.GEMINI_API_KEY; delete process.env.OPENAI_API_KEY;
  const doc = ruleAnalyzeDocument(SAMPLES[2].lines.join('\n'));
  const { plan, meta } = await generateResolutionPlan({ text: '', document: doc });
  assert.equal(meta.engine, 'rules');
  assert.equal(plan.programmeId, 'bisp-kafaalat');
  assert.ok(plan.confirmed.some((c) => c.source === 'document'));
  assert.ok(plan.possible.length >= 1);
  assert.ok(plan.steps.length >= 3);
  assert.match(plan.grievance.en, /\[Your full name\]/);
  assert.match(plan.grievance.en, /KF-2026-310045/);
});
await test('Next action skips steps already done', () => {
  const p = mergeProfile(EMPTY_PROFILE, { hasSchoolAgeChildren: true, childrenInSchool: true, bispStatus: 'beneficiary' });
  const a = assess(p, 'school').find((x) => x.programmeId === 'bisp-taleemi-wazaif')!;
  assert.doesNotMatch(a.nextAction.en, /^Admit the child/);
});
console.log(`\n${n} checks passed`);
