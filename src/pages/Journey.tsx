import { useState } from 'react';
import { ChevronDown, FileText, ListTodo, Route, Trash2 } from 'lucide-react';
import { getProgramme, readiness } from '../../shared/engine';
import { clearAll, setState, useStore } from '../lib/store';
import { tr, useLang, useT } from '../i18n';
import { Button, Card, PageTitle, Progress } from '../components/ui';
import { Checklist } from '../components/ProgrammeCard';
import { PlanView } from './Resolve';

export default function Journey() {
  const lang = useLang();
  const t = useT();
  const s = useStore((x) => x);
  const [openPlan, setOpenPlan] = useState<string | null>(null);
  const programmes = s.savedProgrammes.map(getProgramme).filter((p): p is NonNullable<typeof p> => !!p);

  const outstanding: string[] = [];
  for (const p of programmes) {
    const r = readiness(p, s.profile, s.checklists[p.id]);
    const next = r.items.find((i) => !i.done);
    if (next) outstanding.push(`${p.shortName}: ${tr(next.label, lang)}`);
  }
  for (const pl of s.plans) {
    const i = pl.plan.steps.findIndex((_, idx) => !pl.steps[idx]);
    if (i >= 0) outstanding.push(`${tr(pl.title, lang)}: ${tr(pl.plan.steps[i], lang)}`);
  }

  const empty = programmes.length === 0 && s.plans.length === 0 && s.docs.length === 0;
  return (
    <div className="space-y-6">
      <PageTitle title={t('journey')} sub={lang === 'ur' ? 'آپ کی محفوظ رہنمائی — صرف اس آلے پر، آف لائن بھی دستیاب۔' : 'Your saved guidance — stored only on this device and available offline.'} icon={<Route className="size-7" />} />
      {empty && <Card><p className="text-lg">{t('emptyJourney')}</p><div className="mt-4 flex flex-wrap gap-2"><Button onClick={() => (location.hash = '/assist')}>{t('find')}</Button><Button variant="secondary" onClick={() => (location.hash = '/resolve')}>{t('resolve')}</Button></div></Card>}

      {outstanding.length > 0 && (
        <Card className="border-2 border-gold/40">
          <h2 className="mb-2 flex items-center gap-2 text-lg font-bold"><ListTodo className="size-5 text-gold" aria-hidden />{t('outstanding')}</h2>
          <ul className="list-disc space-y-1 ps-5">{outstanding.map((o, i) => <li key={i}>{o}</li>)}</ul>
        </Card>
      )}

      {programmes.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-emerald-deep">{lang === 'ur' ? 'تجویز کردہ پروگرام اور چیک لسٹ' : 'Recommended programmes & checklists'}</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {programmes.map((p) => (
              <Card key={p.id}>
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div><h3 className="text-lg font-bold">{tr(p.name, lang)}</h3><a href={p.sources[0].url} target="_blank" rel="noopener noreferrer" className="text-sm text-emerald-deep underline" dir="ltr">{p.sources[0].label}</a></div>
                  <button className="grid size-11 place-items-center rounded-xl text-muted hover:bg-paper-2" aria-label={`${t('remove')} ${p.shortName}`} onClick={() => setState((x) => ({ ...x, savedProgrammes: x.savedProgrammes.filter((id) => id !== p.id) }))}><Trash2 className="size-5" /></button>
                </div>
                <Checklist programme={p} profile={s.profile} />
              </Card>
            ))}
          </div>
        </section>
      )}

      {s.plans.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold text-emerald-deep">{lang === 'ur' ? 'محفوظ حل کے منصوبے' : 'Saved resolution plans'}</h2>
          {s.plans.map((pl) => {
            const done = pl.plan.steps.filter((_, i) => pl.steps[i]).length;
            const pct = Math.round((done / pl.plan.steps.length) * 100);
            const open = openPlan === pl.id;
            return (
              <Card key={pl.id}>
                <button className="flex w-full items-center gap-3 text-start" aria-expanded={open} onClick={() => setOpenPlan(open ? null : pl.id)}>
                  <div className="flex-1"><h3 className="font-bold">{tr(pl.title, lang)}</h3><p className="text-sm text-muted" dir="ltr">{new Date(pl.at).toLocaleString()} {pl.reference ? `· ${pl.reference}` : ''}</p><div className="mt-2"><Progress value={pct} /></div></div>
                  <span className="font-extrabold text-emerald-deep" dir="ltr">{pct}%</span>
                  <ChevronDown className={`size-5 transition ${open ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                {open && (
                  <div className="mt-4">
                    <PlanView plan={pl.plan} steps={pl.steps} savedId={pl.id}
                      onToggle={(i, v) => setState((x) => ({ ...x, plans: x.plans.map((p) => (p.id === pl.id ? { ...p, steps: { ...p.steps, [i]: v } } : p)) }))} />
                    <Button className="mt-3" variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => setState((x) => ({ ...x, plans: x.plans.filter((p) => p.id !== pl.id) }))}>{t('remove')}</Button>
                  </div>
                )}
              </Card>
            );
          })}
        </section>
      )}

      {s.docs.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold text-emerald-deep">{lang === 'ur' ? 'محفوظ وضاحتیں' : 'Saved document explanations'}</h2>
          {s.docs.map((d) => (
            <Card key={d.id}>
              <div className="flex items-start gap-3">
                <FileText className="mt-1 size-5 text-gold" aria-hidden />
                <div className="flex-1">
                  <p className="font-bold" dir="auto">{d.analysis.summary[lang].whatIsIt}</p>
                  <p dir="auto">{d.analysis.summary[lang].meaning}</p>
                  <ol className="mt-2 list-decimal ps-5 text-sm">{d.analysis.summary[lang].nextSteps.map((n, i) => <li key={i} dir="auto">{n}</li>)}</ol>
                </div>
                <button className="grid size-11 place-items-center rounded-xl text-muted hover:bg-paper-2" aria-label={t('remove')} onClick={() => setState((x) => ({ ...x, docs: x.docs.filter((y) => y.id !== d.id) }))}><Trash2 className="size-5" /></button>
              </div>
            </Card>
          ))}
        </section>
      )}

      <Card className="bg-paper-2">
        <p className="text-sm text-muted">{lang === 'ur' ? 'HaqAI کوئی اکاؤنٹ نہیں بناتا۔ آپ کا ڈیٹا صرف اسی براؤزر میں محفوظ ہے۔' : 'HaqAI has no accounts. Your data is stored only in this browser.'}</p>
        <Button className="mt-3" variant="secondary" icon={<Trash2 className="size-5" />} onClick={() => { if (confirm(t('deleteConfirm'))) clearAll(); }}>{t('deleteAll')}</Button>
      </Card>
    </div>
  );
}
