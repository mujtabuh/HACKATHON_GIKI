import { useEffect, useState } from 'react';
import { BarChart3, Play, Square, Timer, Trash2, ClipboardCopy } from 'lucide-react';
import { setState, uid, useStore, type State } from '../lib/store';
import { useLang } from '../i18n';
import { Button, Card, PageTitle } from '../components/ui';

type Sc = 'A' | 'B' | 'C';
const SCEN: Record<Sc, { en: string; ur: string; task: { en: string; ur: string } }> = {
  A: { en: 'Scenario A — discover relevant assistance', ur: 'منظر A — متعلقہ امداد تلاش کرنا', task: { en: 'Correct next action: e.g. "check household status on the 8171 portal / complete NSER survey".', ur: 'درست اگلا قدم: مثلاً "8171 پورٹل پر حیثیت چیک کریں / این ایس ای آر سروے کروائیں"۔' } },
  B: { en: 'Scenario B — understand a government notice', ur: 'منظر B — سرکاری نوٹس سمجھنا', task: { en: 'Correct next action: e.g. "submit teacher-verified attendance certificate by the stated date".', ur: 'درست اگلا قدم: مثلاً "مقررہ تاریخ تک استاد سے تصدیق شدہ حاضری سرٹیفکیٹ جمع کرائیں"۔' } },
  C: { en: 'Scenario C — understand a rejected application', ur: 'منظر C — مسترد درخواست سمجھنا', task: { en: 'Correct next action: e.g. "get the child\'s B-Form verified/corrected at NADRA, then return to the enrolment camp".', ur: 'درست اگلا قدم: مثلاً "نادرا سے بچے کا ب فارم درست کروائیں، پھر اندراج کیمپ جائیں"۔' } },
};

export function impactSummary(s: State) {
  const per = (['A', 'B', 'C'] as Sc[]).map((sc) => {
    const trials = s.trials.filter((t) => t.scenario === sc);
    const correct = trials.filter((t) => t.correct);
    const avgSec = correct.length ? correct.reduce((a, t) => a + (t.endedAt - t.startedAt) / 1000, 0) / correct.length : null;
    const base = s.baselines[sc] ?? null;
    const saved = avgSec !== null && base ? base - avgSec : null;
    const pct = saved !== null && base ? (saved / base) * 100 : null;
    return { sc, trials: trials.length, correct: correct.length, avgSec, base, saved, pct };
  });
  const measured = per.filter((p) => p.pct !== null);
  const reductionLabel = measured.length ? `${Math.round(measured.reduce((a, p) => a + (p.pct as number), 0) / measured.length)}%` : 'Pending';
  const allTrials = s.trials.length;
  const completion = allTrials ? Math.round((s.trials.filter((t) => t.correct).length / allTrials) * 100) : null;
  return { per, reductionLabel, completion };
}
const fmtS = (x: number | null) => (x === null ? '—' : x >= 60 ? `${Math.floor(x / 60)}m ${Math.round(x % 60)}s` : `${x.toFixed(1)}s`);

export default function Impact() {
  const lang = useLang();
  const s = useStore((x) => x);
  const sum = impactSummary(s);
  const [running, setRunning] = useState<{ sc: Sc; at: number } | null>(null);
  const [pending, setPending] = useState<{ sc: Sc; at: number; end: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!running) return; const i = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(i); }, [running]);

  const avg = (k: 'assess' | 'document' | 'resolve') => { const ts = s.metrics.timings.filter((t) => t.kind === k); return ts.length ? ts.reduce((a, t) => a + t.ms, 0) / ts.length / 1000 : null; };
  const aiShare = s.metrics.timings.length ? Math.round((s.metrics.timings.filter((t) => t.engine === 'gemini' || t.engine === 'openai').length / s.metrics.timings.length) * 100) : null;

  const exportJson = () => navigator.clipboard?.writeText(JSON.stringify({ trials: s.trials, baselines: s.baselines, metrics: { ...s.metrics, timings: undefined }, summary: sum }, null, 2));

  return (
    <div className="space-y-6" dir="ltr">
      <PageTitle title={lang === 'ur' ? 'اثرات کا ڈیش بورڈ' : 'Impact dashboard'} sub="Only measured values from this device are shown. Nothing here is estimated unless labelled." icon={<BarChart3 className="size-7" />} />

      <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { v: s.metrics.assessments, l: 'Assistance assessments completed', tag: 'Measured' },
          { v: s.metrics.documents, l: 'Documents analysed', tag: 'Measured' },
          { v: s.metrics.plans, l: 'Action plans generated', tag: 'Measured' },
          { v: fmtS(avg('assess')), l: 'Avg. assessment processing', tag: 'Measured' },
          { v: fmtS(avg('document')), l: 'Avg. document processing', tag: 'Measured' },
          { v: sum.completion === null ? '—' : `${sum.completion}%`, l: 'Task completion rate (tests)', tag: 'Tested' },
        ].map((m) => (
          <Card key={m.l} className="p-4!">
            <span className="rounded bg-emerald-soft px-1.5 text-[0.65rem] font-bold uppercase text-emerald-deep">{m.tag}</span>
            <div className="mt-2 text-2xl font-extrabold text-emerald-deep">{m.v}</div>
            <div className="text-xs font-semibold text-muted">{m.l}</div>
          </Card>
        ))}
      </section>
      {aiShare !== null && <p className="text-sm text-muted">Share of requests processed by a live AI model (vs rule-based fallback): <strong>{aiShare}%</strong>. Avg. HaqResolve processing: <strong>{fmtS(avg('resolve'))}</strong>.</p>}

      <Card>
        <h2 className="text-xl font-extrabold text-emerald-deep">Primary metric: time to identify the next correct action</h2>
        <p className="mt-1 text-muted">Run a timed test with a participant for each scenario. Enter a baseline measured manually with conventional methods (e.g. web search, asking around). Time saved = baseline − HaqAI time. Reduction = time saved ÷ baseline × 100.</p>
        <div className="mt-5 space-y-4">
          {sum.per.map((p) => {
            const sc = p.sc as Sc;
            return (
              <div key={sc} className="rounded-2xl border border-emerald-deep/10 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="max-w-xl"><h3 className="font-bold">{SCEN[sc].en}</h3><p className="text-sm text-muted">{SCEN[sc].task.en}</p><span className="mt-1 inline-block rounded bg-gold-soft px-1.5 text-[0.65rem] font-bold uppercase text-[#6b4c00]">Synthetic demonstration scenario</span></div>
                  <div className="flex flex-wrap items-center gap-2">
                    {running?.sc === sc ? (
                      <Button variant="gold" icon={<Square className="size-4" />} onClick={() => { setPending({ sc, at: running.at, end: Date.now() }); setRunning(null); }}>Stop · {fmtS((now - running.at) / 1000)}</Button>
                    ) : (
                      <Button variant="secondary" disabled={!!running || !!pending} icon={<Play className="size-4" />} onClick={() => { setRunning({ sc, at: Date.now() }); setNow(Date.now()); }}>Start timed test</Button>
                    )}
                  </div>
                </div>
                {pending?.sc === sc && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-gold-soft p-3">
                    <span className="font-semibold">Did the participant identify the correct next action? ({fmtS((pending.end - pending.at) / 1000)})</span>
                    {[true, false].map((c) => (
                      <Button key={String(c)} variant={c ? 'primary' : 'secondary'} onClick={() => { setState((x) => ({ ...x, trials: [...x.trials, { id: uid(), scenario: sc, startedAt: pending.at, endedAt: pending.end, correct: c }] })); setPending(null); }}>{c ? 'Yes' : 'No'}</Button>
                    ))}
                    <Button variant="ghost" onClick={() => setPending(null)}>Discard</Button>
                  </div>
                )}
                <div className="mt-3 grid gap-3 sm:grid-cols-4">
                  <label className="text-sm">
                    <span className="font-semibold">Baseline (seconds) <span className="rounded bg-paper-2 px-1 text-[0.65rem] font-bold uppercase">Manually measured</span></span>
                    <input type="number" min={1} inputMode="numeric" value={p.base ?? ''} placeholder="not measured"
                      onChange={(e) => { const v = Number(e.target.value); setState((x) => ({ ...x, baselines: { ...x.baselines, [sc]: v > 0 ? v : undefined } })); }}
                      className="mt-1 block min-h-11 w-full rounded-xl border border-emerald-deep/20 px-3" />
                  </label>
                  <div className="text-sm"><span className="font-semibold">HaqAI time (avg, correct)</span><div className="mt-1 text-xl font-extrabold">{fmtS(p.avgSec)}</div><span className="text-xs text-muted">{p.correct}/{p.trials} correct trials · Tested</span></div>
                  <div className="text-sm"><span className="font-semibold">Time saved</span><div className="mt-1 text-xl font-extrabold">{p.saved === null ? '—' : fmtS(p.saved)}</div></div>
                  <div className="text-sm"><span className="font-semibold">Reduction</span><div className="mt-1 text-xl font-extrabold text-emerald-deep">{p.pct === null ? (p.base ? 'Test pending' : 'Baseline testing pending') : `${Math.round(p.pct)}%`}</div></div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="secondary" icon={<ClipboardCopy className="size-4" />} onClick={exportJson}>Copy results as JSON</Button>
          <Button variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => { if (confirm('Delete all test trials and baselines on this device?')) setState((x) => ({ ...x, trials: [], baselines: {} })); }}>Reset tests</Button>
        </div>
      </Card>
      <p className="flex items-center gap-2 text-sm text-muted"><Timer className="size-4" aria-hidden />No user counts, money saved or social impact figures are shown because none have been measured.</p>
    </div>
  );
}
