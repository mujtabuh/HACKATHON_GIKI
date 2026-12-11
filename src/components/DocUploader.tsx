import { useEffect, useRef, useState } from 'react';
import { Camera, FileUp, FileText, Lock, X } from 'lucide-react';
import { SAMPLES } from '../../shared/samples';
import type { Meta } from '../../shared/types';
import type { DocumentAnalysis } from '../../shared/schemas';
import { prepareFile, renderSample, type Prepared } from '../lib/files';
import { api, ApiError } from '../lib/api';
import { recordTiming } from '../lib/store';
import { tr, useLang, useT } from '../i18n';
import { Button, ErrorBox, Loading } from './ui';

export interface DocResultData { analysis: DocumentAnalysis; meta: Meta; preview: string | null }

/** Shared upload → consent → analyse flow used by the Document and HaqResolve screens. */
export function DocUploader({ purpose, onResult, initialSample, autoRun }: { purpose: 'document' | 'resolve'; onResult: (r: DocResultData) => void; initialSample?: string | null; autoRun?: boolean }) {
  const lang = useLang();
  const t = useT();
  const [file, setFile] = useState<Prepared | null>(() => { const s = SAMPLES.find((x) => x.id === initialSample); return s ? renderSample(s) : null; });
  const [text, setText] = useState('');
  const [consent, setConsent] = useState(!!initialSample);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cam = useRef<HTMLInputElement>(null);
  const up = useRef<HTMLInputElement>(null);
  const autoDone = useRef(false);

  const pick = async (f?: File | null) => {
    if (!f) return;
    setError(null);
    try { setFile(await prepareFile(f)); } catch (e) { setError((e as Error).message); }
  };

  const analyse = async (fileArg = file, consentArg = consent) => {
    if (!fileArg && !text.trim()) { setError(lang === 'ur' ? 'پہلے تصویر لیں، فائل اپ لوڈ کریں یا متن لکھیں۔' : 'Please take a photo, upload a file or paste the text first.'); return; }
    if (!consentArg) { setError(lang === 'ur' ? 'براہِ کرم پہلے رضامندی کے خانے پر نشان لگائیں۔' : 'Please tick the consent box first.'); return; }
    setLoading(true); setError(null);
    const start = performance.now();
    try {
      let r;
      try {
        r = await api.document({ file: fileArg ? { mimeType: fileArg.mimeType, data: fileArg.data } : undefined, text: text.trim() || undefined });
      } catch (e) {
        // A synthetic sample's text is known, so when AI is unavailable we can still demonstrate with labelled pattern matching.
        const sample = SAMPLES.find((s) => s.id === fileArg?.sampleId);
        if (sample && e instanceof ApiError && ['no_provider', 'rate_limited', 'bad_response', 'network'].includes(e.code)) {
          r = await api.document({ text: sample.lines.join('\n') });
          r.meta = { ...r.meta, engine: 'scripted', notice: `AI image reading unavailable (${e.message.split('.')[0]}). Demonstration used the sample's known text with rule-based pattern matching.` };
        } else throw e;
      }
      recordTiming('document', performance.now() - start, r.meta.engine);
      onResult({ analysis: r.analysis, meta: r.meta, preview: fileArg?.previewUrl ?? null });
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    if (autoRun && file && !autoDone.current) { autoDone.current = true; analyse(file, true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const samples = SAMPLES.filter((s) => purpose === 'resolve' ? s.purpose === 'resolve' : true);

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-2xl bg-gold-soft p-4 text-[#4a3505]">
        <Lock className="mt-1 size-5 shrink-0" aria-hidden />
        <div>
          <p className="text-sm">{t('privacyDoc')}</p>
          <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
            <input type="checkbox" className="size-5 accent-[#064e3b]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />{t('consent')}
          </label>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        <input ref={up} type="file" accept="image/png,image/jpeg,image/webp,application/pdf" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        <Button size="lg" variant="secondary" onClick={() => cam.current?.click()} icon={<Camera className="size-6" />}>{t('takePhoto')}</Button>
        <Button size="lg" variant="secondary" onClick={() => up.current?.click()} icon={<FileUp className="size-6" />}>{t('uploadFile')}</Button>
      </div>

      {file && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-deep/15 bg-white p-3">
          {file.previewUrl ? <img src={file.previewUrl} alt={lang === 'ur' ? 'منتخب کاغذ کا پیش منظر' : 'Preview of the selected document'} className="h-28 w-auto max-w-[45%] rounded-lg border object-contain" /> : <FileText className="size-12 text-emerald-deep" aria-hidden />}
          <div className="min-w-0 flex-1"><p className="truncate font-semibold" dir="ltr">{file.name}</p>{file.sampleId && <p className="text-sm font-semibold text-rose-800">Synthetic sample · fictional data</p>}</div>
          <button onClick={() => setFile(null)} className="grid size-11 place-items-center rounded-xl hover:bg-paper-2" aria-label={t('remove')}><X className="size-5" /></button>
        </div>
      )}

      <div>
        <label htmlFor={`paste-${purpose}`} className="mb-1 block font-semibold">{t('pasteText')}</label>
        <textarea id={`paste-${purpose}`} value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={6000}
          className="w-full rounded-2xl border border-emerald-deep/20 bg-paper p-3 outline-none focus:border-emerald-deep" placeholder={lang === 'ur' ? 'ایس ایم ایس یا خط کا متن…' : 'SMS or letter text…'} />
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-muted">{t('samples')}</p>
        <div className="flex flex-wrap gap-2">
          {samples.map((s) => (
            <button key={s.id} onClick={() => { setFile(renderSample(s)); setConsent(true); setError(null); }}
              className={`min-h-11 rounded-full border px-3 py-1 text-sm font-semibold ${file?.sampleId === s.id ? 'border-emerald-deep bg-emerald-soft text-emerald-deep' : 'border-emerald-deep/15 bg-white text-muted hover:text-emerald-deep'}`}>
              {tr(s.title, lang)}
            </button>
          ))}
        </div>
      </div>

      <Button size="lg" onClick={() => analyse()} loading={loading} icon={<FileText className="size-5" />}>{purpose === 'resolve' ? (lang === 'ur' ? 'کاغذ پڑھیں' : 'Read this document') : t('analyse')}</Button>
      {loading && <Loading label={lang === 'ur' ? 'کاغذ پڑھا جا رہا ہے…' : 'Reading the document…'} />}
      {error && <ErrorBox message={error} onRetry={() => analyse()} />}
    </div>
  );
}
