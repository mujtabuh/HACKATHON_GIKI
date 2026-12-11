import { FileSearch, HandCoins, PlayCircle, Wrench } from 'lucide-react';
import { DEMO_TEXTS } from '../../shared/samples';
import { go } from '../App';
import { useLang } from '../i18n';
import { Button, Card, PageTitle } from '../components/ui';

export default function Demo() {
  const lang = useLang();
  const demos = [
    { Icon: HandCoins, to: '/assist?demo=1', title: { en: 'Demo 1 — Financial assistance discovery', ur: 'ڈیمو 1 — مالی امداد کی تلاش' },
      what: { en: 'A low-income mother describes her household in Roman Urdu. Shows: language understanding → structured profile → retrieval → deterministic eligibility → one-at-a-time follow-up questions → readiness checklist.', ur: 'کم آمدنی والی ماں رومن اردو میں اپنا حال بتاتی ہے۔ دکھاتا ہے: زبان کی سمجھ ← منظم پروفائل ← پروگرام تلاش ← طے شدہ اہلیت ← ایک ایک سوال ← تیاری چیک لسٹ۔' },
      input: `"${DEMO_TEXTS.discovery}"` },
    { Icon: FileSearch, to: '/document?sample=sample-attendance-notice', title: { en: 'Demo 2 — Document understanding', ur: 'ڈیمو 2 — کاغذ کی سمجھ' },
      what: { en: 'A synthetic education-stipend notice is rendered as an image and read by the multimodal AI. Shows: extraction (reference, dates, deadline), plain Urdu explanation, recommended action, audio.', ur: 'تعلیمی وظیفے کا مصنوعی نوٹس تصویر کی صورت میں اے آئی پڑھتا ہے۔ دکھاتا ہے: حوالہ، تاریخیں، آخری تاریخ، آسان اردو وضاحت، اگلا قدم، آڈیو۔' },
      input: 'Synthetic notice: attendance below 70%' },
    { Icon: Wrench, to: '/resolve?demo=1', title: { en: 'Demo 3 — Application recovery (HaqResolve)', ur: 'ڈیمو 3 — درخواست کی بحالی (HaqResolve)' },
      what: { en: 'A synthetic rejection notice ("B-Form could not be verified"). Shows: reason extraction, confirmed vs possible barriers, plan grounded in verified guidance, grievance draft, interactive checklist.', ur: 'مصنوعی مسترد نوٹس ("ب فارم کی تصدیق نہیں ہو سکی")۔ دکھاتا ہے: وجہ کی نشاندہی، تصدیق شدہ بمقابلہ ممکنہ رکاوٹیں، تصدیق شدہ رہنمائی پر مبنی منصوبہ، درخواست کا مسودہ، چیک لسٹ۔' },
      input: 'Synthetic rejection: B-Form not verified' },
  ];
  return (
    <div className="space-y-6">
      <PageTitle title={lang === 'ur' ? 'ڈیمو موڈ' : 'Demo Mode'} sub={lang === 'ur' ? 'ہر ڈیمو اصل پائپ لائن چلاتا ہے۔ اگر اے آئی دستیاب نہ ہو تو نتیجے پر واضح لیبل ہوگا۔ ججز اپنا متن اور تصاویر بھی دے سکتے ہیں۔' : 'Each demo runs the real pipeline. If the AI provider is unavailable, the fallback is clearly labelled. Judges can also enter their own text and photos on any screen.'} icon={<PlayCircle className="size-7" />} />
      <div className="grid gap-4 lg:grid-cols-3">
        {demos.map(({ Icon, to, title, what, input }) => (
          <Card key={to} className="flex flex-col">
            <div className="mb-3 grid size-14 place-items-center rounded-2xl bg-emerald-soft text-emerald-deep"><Icon className="size-8" aria-hidden /></div>
            <h2 className="text-lg font-extrabold">{title[lang]}</h2>
            <p className="mt-2 flex-1 text-muted">{what[lang]}</p>
            <p className="mt-3 rounded-xl bg-paper p-3 text-sm" dir="ltr">{input}</p>
            <Button className="mt-4" size="lg" onClick={() => go(to)} icon={<PlayCircle className="size-5" />}>{lang === 'ur' ? 'چلائیں' : 'Run demo'}</Button>
          </Card>
        ))}
      </div>
      <p className="text-sm text-muted">{lang === 'ur' ? 'تمام نمونہ کاغذات فرضی ہیں اور ان پر "SYNTHETIC" کا واٹر مارک ہے۔' : 'All sample documents are fictional and watermarked "SYNTHETIC". They are not real notices from any authority.'}</p>
    </div>
  );
}
