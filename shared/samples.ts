// Synthetic demo documents. Every one is fictional and watermarked – they are NOT real notices.
// The client renders these lines into an image so the real AI pipeline can read them like a photo.
import type { Bi } from './types';

export interface SampleDoc {
  id: string;
  title: Bi;
  purpose: 'document' | 'resolve';
  lines: string[];
}

export const SAMPLE_WATERMARK = 'SYNTHETIC DEMO DOCUMENT — NOT ISSUED BY ANY AUTHORITY';

export const SAMPLES: SampleDoc[] = [
  {
    id: 'sample-attendance-notice',
    title: { en: 'Education stipend attendance notice', ur: 'تعلیمی وظیفہ حاضری نوٹس' },
    purpose: 'document',
    lines: [
      'Education Stipend — Compliance Notice',
      'Reference No: TW-2026-448190',
      'Date of issue: 02-12-2026',
      'Beneficiary: Amina Bibi (fictional)   Child: Ali, Class 4',
      'Programme: Benazir Taleemi Wazaif',
      'School attendance recorded for July–September 2026 is 58%,',
      'which is below the required 70%. The stipend for this quarter',
      'has been withheld.',
      'Action required: ensure at least 70% attendance this quarter.',
      'If the recorded attendance is incorrect, submit a teacher-verified',
      'attendance certificate at the field office by 31-12-2026.',
      'Non-compliance for three consecutive quarters may lead to suspension.',
      'حاضری 70 فیصد سے کم ہے۔ وظیفہ روک دیا گیا ہے۔',
    ],
  },
  {
    id: 'sample-bform-rejection',
    title: { en: 'Enrolment rejected: B-Form not verified', ur: 'اندراج مسترد: ب فارم کی تصدیق نہیں ہوئی' },
    purpose: 'resolve',
    lines: [
      'Enrolment Status Message',
      'Application ID: TW-ENR-2026-77215',
      'Date: 18-11-2026',
      'Programme: Benazir Taleemi Wazaif',
      'Status: Enrolment NOT successful',
      "Reason: Child's B-Form (CRC) could not be verified with NADRA records.",
      "Please bring the correct NADRA-issued B-Form, the mother's CNIC",
      'and the teacher-verified admission slip to the enrolment camp.',
      'وجہ: بچے کے ب فارم کی نادرا ریکارڈ سے تصدیق نہیں ہو سکی۔',
    ],
  },
  {
    id: 'sample-household-rejection',
    title: { en: 'Assistance not approved: household not verified', ur: 'امداد منظور نہیں: گھرانے کی تصدیق نہیں ہوئی' },
    purpose: 'resolve',
    lines: [
      'Application Status Notice',
      'Reference: KF-2026-310045',
      'Date: 25-11-2026',
      'Programme: Benazir Kafaalat',
      'Status: Not eligible at this time',
      'Reason: Household information could not be verified.',
      'For further information contact your tehsil office.',
      'درخواست کی حیثیت: فی الحال اہل نہیں',
      'وجہ: گھرانے کی معلومات کی تصدیق نہیں ہو سکی۔',
    ],
  },
];

export const DEMO_TEXTS = {
  discovery: 'Meri mahana amadni 25 hazaar hai, mere teen bachay hain jo school jate hain aur main kiraye ke ghar mein rehti hoon. Lahore mein rehti hoon.',
  resolveVoice: 'Meri financial assistance ki application reject ho gayi hai aur mujhe wajah samajh nahi aa rahi.',
};
