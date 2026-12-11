import { Route, ArrowRight } from 'lucide-react';
import { Card, MicButton } from '../components/ui';
import { ServiceCards, prefill } from './Landing';
import { useLang } from '../i18n';
import { useStore } from '../lib/store';
import { getProgramme, readiness } from '../../shared/engine';

export default function Home() {
  const lang = useLang();
  const saved = useStore((s) => s.savedProgrammes);
  const plans = useStore((s) => s.plans);
  const profile = useStore((s) => s.profile);
  const checklists = useStore((s) => s.checklists);
  return (
    <div className="space-y-8">
      <Card className="flex flex-col items-center gap-4 bg-gradient-to-b from-white to-emerald-soft/50 py-8 text-center">
        <h1 className="text-3xl font-extrabold text-emerald-deep"><span className="urdu" lang="ur">آپ کس چیز میں مدد چاہتے ہیں؟</span></h1>
        <p className="text-lg font-semibold text-muted" lang="en" dir="ltr">What do you need help with?</p>
        <MicButton big onText={(txt, final) => { if (final && txt.trim()) prefill(txt); }} label={lang === 'ur' ? 'دبائیں اور بولیں' : 'Tap and speak'} />
      </Card>
      <ServiceCards />
      {(saved.length > 0 || plans.length > 0) && (
        <a href="#/journey" className="card flex items-center gap-4 p-5 hover:border-emerald-deep/40">
          <div className="grid size-12 place-items-center rounded-2xl bg-gold-soft text-[#7a5a12]"><Route className="size-7" aria-hidden /></div>
          <div className="flex-1">
            <p className="font-bold">{lang === 'ur' ? 'میرا سفر جاری رکھیں' : 'Continue My Journey'}</p>
            <p className="text-sm text-muted">
              {saved.map((id) => { const p = getProgramme(id); return p ? `${p.shortName} ${readiness(p, profile, checklists[id]).score}%` : ''; }).filter(Boolean).join(' · ')}
              {plans.length > 0 && ` · ${plans.length} ${lang === 'ur' ? 'منصوبے' : 'plan(s)'}`}
            </p>
          </div>
          <ArrowRight className="size-5 text-emerald-deep rtl:rotate-180" aria-hidden />
        </a>
      )}
    </div>
  );
}
