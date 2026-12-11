import { BookOpen } from 'lucide-react';
import { PROGRAMMES } from '../../shared/engine';
import { useStore } from '../lib/store';
import { useLang } from '../i18n';
import { PageTitle } from '../components/ui';
import { ProgrammeCard } from '../components/ProgrammeCard';

export default function Programmes() {
  const lang = useLang();
  const profile = useStore((s) => s.profile);
  return (
    <div className="space-y-6">
      <PageTitle title={lang === 'ur' ? 'پروگراموں کی معلومات' : 'Programme information'}
        sub={lang === 'ur' ? 'منتخب سرکاری پروگرام، تصدیق کی حیثیت اور ذرائع کے ساتھ۔ یہ معلومات آف لائن بھی دستیاب ہیں۔' : 'Curated programmes with verification status and official sources. Available offline.'}
        icon={<BookOpen className="size-7" />} />
      <p className="rounded-xl bg-paper-2 px-4 py-3 text-sm">
        {lang === 'ur'
          ? 'ہر ریکارڈ پر تصدیق کی تاریخ درج ہے۔ "نمائشی ڈیٹا" والے ریکارڈ سرکاری پالیسی نہیں — ان پر کوئی اہلیت اصول لاگو نہیں ہوتا۔'
          : 'Every record shows when its source was checked. Records marked "Demonstration data" are not official policy and no eligibility rules are applied to them.'}
      </p>
      <div className="space-y-4">{PROGRAMMES.map((p) => <ProgrammeCard key={p.id} programme={p} profile={profile} />)}</div>
    </div>
  );
}
