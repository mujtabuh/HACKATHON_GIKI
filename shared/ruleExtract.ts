// Rule-based (non-AI) profile extractor for English, Roman Urdu and Urdu script.
// Used when no AI provider is configured or reachable, and offline in the browser.
// It only sets a field when an explicit cue is present – otherwise the field stays null.
import { EMPTY_PROFILE, type AssistanceType, type CitizenProfile, type Province } from './types';

const URDU_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const NUM_WORDS: Record<string, number> = {
  ek: 1, aik: 1, one: 1, 'ایک': 1, do: 2, two: 2, 'دو': 2, teen: 3, tin: 3, three: 3, 'تین': 3,
  char: 4, chaar: 4, four: 4, 'چار': 4, panch: 5, paanch: 5, five: 5, 'پانچ': 5,
  chay: 6, chhe: 6, che: 6, six: 6, 'چھ': 6, saat: 7, sat: 7, seven: 7, 'سات': 7,
  aath: 8, ath: 8, eight: 8, 'آٹھ': 8, nau: 9, nine: 9, 'نو': 9, das: 10, dus: 10, ten: 10, 'دس': 10,
  barah: 12, pandrah: 15, bees: 20, pachees: 25, tees: 30, chalees: 40, pachas: 50,
};

function normalise(text: string) {
  let t = text.toLowerCase();
  t = t.replace(/[۰-۹]/g, (d) => String(URDU_DIGITS.indexOf(d))).replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
  return t.replace(/(\d),(\d{3})/g, '$1$2');
}
const has = (t: string, ...cues: string[]) => cues.some((c) => t.includes(c));
const num = (s: string) => (/^\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NUM_WORDS[s] ?? null);

const CITY_PROVINCE: [string[], Province][] = [
  [['punjab', 'پنجاب', 'lahore', 'لاہور', 'multan', 'faisalabad', 'rawalpindi', 'gujranwala', 'sialkot', 'bahawalpur', 'sargodha', 'sahiwal', 'dg khan'], 'punjab'],
  [['sindh', 'سندھ', 'karachi', 'کراچی', 'hyderabad', 'sukkur', 'larkana', 'thar', 'mirpurkhas'], 'sindh'],
  [['khyber', 'kpk', ' kp ', 'خیبر', 'peshawar', 'پشاور', 'mardan', 'swat', 'abbottabad', 'kohat', 'bannu', 'dera ismail'], 'kp'],
  [['balochistan', 'بلوچستان', 'quetta', 'کوئٹہ', 'gwadar', 'turbat', 'khuzdar'], 'balochistan'],
  [['islamabad', 'اسلام آباد'], 'ict'],
  [['gilgit', 'گلگت', 'skardu', 'hunza'], 'gb'],
  [['azad kashmir', 'ajk', 'آزاد کشمیر', 'muzaffarabad', 'mirpur'], 'ajk'],
];

export function ruleExtractProfile(text: string): { profile: CitizenProfile; intent: string; language: string } {
  const t = ' ' + normalise(text) + ' ';
  const p: CitizenProfile = { ...EMPTY_PROFILE, assistanceTypes: [], circumstances: [] };
  const types = new Set<AssistanceType>();

  // Income: "25 hazaar", "25000", "25k", "pachees hazar", "۲۵ ہزار"
  const inc = t.match(/(\d+(?:\.\d+)?|[a-z]+)\s*(hazaar|hazar|hazār|thousand|k\b|ہزار)/);
  const incomeCue = has(t, 'amdani', 'aamdani', 'income', 'salary', 'tankhwah', 'tankhwa', 'kamata', 'kamati', 'kamai', 'آمدنی', 'تنخواہ', 'کمائی', 'mahana', 'monthly', 'ماہانہ');
  if (inc) {
    const n = num(inc[1]);
    if (n !== null) p.monthlyIncomePKR = Math.round(n * 1000);
  } else if (incomeCue) {
    const plain = t.match(/(?:rs\.?|rupees?|روپے)?\s*(\d{4,6})\s*(?:rs|rupees?|روپے)?/);
    if (plain) p.monthlyIncomePKR = parseInt(plain[1], 10);
  }
  if (has(t, 'koi amdani nahi', 'no income', 'کوئی آمدنی نہیں')) p.monthlyIncomePKR = 0;

  // Children
  const kids = t.match(/(\d+|[a-z]+|[؀-ۿ]+)\s+(bachay|bachey|bache|bachon|bachchay|children|kids|bacha|بچے|بچوں|بچیاں|بیٹے|بیٹیاں)/);
  if (kids) { const n = num(kids[1]); if (n !== null && n < 20) p.childrenCount = n; }
  const hh = t.match(/(\d+|[a-z]+|[؀-ۿ]+)\s+(afraad|afrad|log|members|people|افراد)/);
  if (hh) { const n = num(hh[1]); if (n !== null && n < 40) p.householdSize = n; }

  if (has(t, 'kiraye', 'kiraya', 'kirae', 'rent', 'کرائے', 'کرایہ')) p.housing = 'rented';
  else if (has(t, 'apna ghar', 'own house', 'اپنا گھر')) p.housing = 'owned';

  if (has(t, 'rehti', 'karti hoon', 'karti hun', 'meri shadi', 'bewa', 'widow', 'hamla', 'pregnant', 'رہتی', 'کرتی ہوں', 'بیوہ', 'حاملہ', 'shohar', 'شوہر', 'husband')) p.gender = 'female';
  else if (has(t, 'rehta hoon', 'rehta hun', 'karta hoon', 'karta hun', 'رہتا', 'کرتا ہوں', 'biwi', 'wife', 'بیوی')) p.gender = 'male';
  if (has(t, 'khwaja sira', 'transgender', 'خواجہ سرا')) p.gender = 'transgender';

  if (has(t, 'bewa', 'widow', 'بیوہ', 'shohar faut', 'shohar ka intiqal', 'husband died', 'husband passed', 'شوہر فوت', 'انتقال')) p.maritalStatus = 'widowed';
  else if (has(t, 'talaq', 'divorce', 'طلاق')) p.maritalStatus = 'divorced';

  if (has(t, 'dihari', 'dehari', 'diharri', 'daily wage', 'daily-wage', 'mazdoor', 'mazdoori', 'labour', 'labor', 'دیہاڑی', 'مزدور')) p.employment = 'daily_wage';
  else if (has(t, 'berozgar', 'be rozgar', 'unemployed', 'no job', 'naukri nahi', 'بے روزگار', 'نوکری نہیں')) p.employment = 'unemployed';
  else if (has(t, 'sarkari naukri', 'government job', 'govt job', 'سرکاری نوکری')) p.employment = 'government';
  else if (has(t, 'kisan', 'farmer', 'kheti', 'کسان', 'کھیتی')) p.employment = 'farmer';
  else if (has(t, 'gharon mein kaam', 'domestic work', 'silai', 'sewing', 'rehri', 'thela', 'سلائی', 'ریڑھی')) p.employment = 'informal';

  if (has(t, 'mazoor', 'maazoor', 'mazur', 'disabled', 'disability', 'handicap', 'معذور', 'معذوری')) p.hasDisabilityInHousehold = true;
  if (has(t, 'hamla', 'pregnant', 'umeed se', 'حاملہ', 'امید سے', 'doodh pila', 'breastfeed', 'دودھ پلا')) { p.isPregnantOrLactating = true; p.gender = 'female'; types.add('nutrition'); }
  if (has(t, 'chota bacha', 'newborn', 'infant', 'nawzaida', 'نومولود', 'شیر خوار')) p.hasChildUnder2 = true;
  if (has(t, 'student', 'talib', 'parhta hoon', 'parhti hoon', 'parh raha', 'parh rahi', 'university', 'college mein', 'matric', 'طالب علم', 'پڑھتا ہوں', 'پڑھتی ہوں', 'یونیورسٹی')) p.isStudent = true;
  if (has(t, 'school jate', 'school jaate', 'school jatay', 'school mein', 'in school', 'اسکول جاتے', 'اسکول میں')) { p.childrenInSchool = true; p.hasSchoolAgeChildren = true; }
  if (has(t, 'school nahi', 'not in school', 'out of school', 'اسکول نہیں')) p.childrenInSchool = false;

  if (has(t, 'kafalat milti', 'kafaalat milti', 'bisp se paise', 'bisp ki raqam milti', 'benazir milta', 'receive bisp', 'kafaalat beneficiary', 'کفالت ملتی', 'بی آئی ایس پی سے پیسے')) p.bispStatus = 'beneficiary';
  else if (has(t, 'registered nahi', 'register nahi', 'never registered', 'not registered', 'survey nahi', 'رجسٹر نہیں', 'سروے نہیں')) p.bispStatus = 'not_registered';
  else if (has(t, 'ahal nahi', 'ahl nahi', 'mustahiq nahi', 'not eligible', 'نااہل', 'مستحق نہیں')) p.bispStatus = 'registered_not_beneficiary';

  if (has(t, 'cnic', 'shanakhti', 'id card', 'شناختی')) {
    if (has(t, 'cnic nahi', 'card nahi', 'no cnic', 'expired', 'expire', 'میعاد', 'شناختی کارڈ نہیں')) p.hasCNIC = false;
    else if (has(t, 'cnic hai', 'card hai', 'have cnic', 'شناختی کارڈ ہے')) p.hasCNIC = true;
  }

  for (const [cues, prov] of CITY_PROVINCE) if (has(t, ...cues)) { p.province = prov; break; }

  if (has(t, 'ilaj', 'ilaaj', 'hospital', 'bimar', 'beemar', 'bemari', 'operation', 'medical', 'treatment', 'dawai', 'علاج', 'ہسپتال', 'بیمار', 'بیماری', 'دوائی')) { p.medicalNeed = true; types.add('medical'); }
  if (has(t, 'taleem', 'school', 'fees', 'fee', 'education', 'scholarship', 'wazifa', 'parhai', 'padhai', 'تعلیم', 'اسکول', 'فیس', 'وظیفہ', 'پڑھائی')) types.add('education');
  if (has(t, 'madad', 'imdad', 'paisay', 'paise', 'financial', 'cash', 'money', 'raqam', 'guzara', 'گزارا', 'مدد', 'امداد', 'پیسے', 'رقم', 'mali', 'maali', 'مالی')) types.add('cash');
  if (p.childrenCount && p.childrenCount > 0 && p.hasSchoolAgeChildren === null && has(t, 'school', 'parh', 'اسکول')) p.hasSchoolAgeChildren = true;
  if (p.monthlyIncomePKR !== null || (types.size === 0 && p.childrenCount !== null)) types.add('cash');
  p.assistanceTypes = [...types];

  if (p.monthlyIncomePKR !== null && p.childrenCount !== null && p.householdSize === null) {
    // Household size is NOT inferred – it stays unknown unless stated.
  }
  if (p.housing === 'rented') p.circumstances.push('Lives in rented housing');
  if (p.maritalStatus === 'widowed') p.circumstances.push('Widowed');

  const isUrdu = /[؀-ۿ]/.test(text);
  const isRoman = /\b(hai|hain|meri|mera|mujhe|nahi|kya|aur|ghar|bachay|hoon)\b/i.test(text);
  const language = isUrdu ? 'ur' : isRoman ? 'roman_ur' : 'en';
  const intent = has(t, 'reject', 'rejected', 'mustarad', 'مسترد', 'nahi mili', 'band ho', 'ruk gay', 'masla', 'problem', 'complaint', 'shikayat', 'شکایت', 'مسئلہ')
    ? 'resolve_problem'
    : has(t, 'notice', 'letter', 'khat', 'document', 'خط', 'نوٹس') ? 'understand_document' : 'find_assistance';
  return { profile: p, intent, language };
}
