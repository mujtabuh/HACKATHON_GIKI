import { useEffect, useState } from 'react';
import { Contrast, Home as HomeIcon, BookOpen, Route, BarChart3, PlayCircle, WifiOff, Type } from 'lucide-react';
import { setState, useStore } from './lib/store';
import { api } from './lib/api';
import { useLang, useT } from './i18n';
import Landing from './pages/Landing';
import Home from './pages/Home';
import Assist from './pages/Assist';
import DocumentPage from './pages/DocumentPage';
import Resolve from './pages/Resolve';
import Journey from './pages/Journey';
import Programmes from './pages/Programmes';
import Impact from './pages/Impact';
import Demo from './pages/Demo';

export function useRoute() {
  const parse = () => {
    const h = window.location.hash.replace(/^#/, '') || '/';
    const [path, q = ''] = h.split('?');
    return { path, params: new URLSearchParams(q) };
  };
  const [r, setR] = useState(parse);
  useEffect(() => {
    const on = () => { setR(parse()); window.scrollTo({ top: 0 }); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}
export const go = (to: string) => { window.location.hash = to; };

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <a href="#/" className="flex items-center gap-2.5" aria-label="HaqAI home">
      <svg viewBox="0 0 64 64" className="size-9" aria-hidden><rect width="64" height="64" rx="16" fill={light ? '#faf7f0' : '#064e3b'} /><path d="M32 12c-9 0-16 6.6-16 15 0 4.7 2.2 8.9 5.8 11.6L20 50l9.6-6.2c.8.1 1.6.2 2.4.2 9 0 16-6.6 16-15S41 12 32 12z" fill={light ? '#064e3b' : '#faf7f0'} /><path d="M25 27.5l5 5 9-10" stroke="#b8913a" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span className={`text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-emerald-deep'}`} dir="ltr">Haq<span className="text-gold">AI</span></span>
    </a>
  );
}

function A11yControls() {
  const s = useStore((x) => x.settings);
  const t = useT();
  const next = { md: 'lg', lg: 'xl', xl: 'md' } as const;
  return (
    <div className="flex items-center gap-1.5">
      <button onClick={() => setState((x) => ({ ...x, settings: { ...x.settings, lang: x.settings.lang === 'ur' ? 'en' : 'ur' } }))}
        className="min-h-11 rounded-xl border border-emerald-deep/20 bg-white px-3 font-semibold text-emerald-deep hover:bg-emerald-soft"
        aria-label={s.lang === 'ur' ? 'Switch to English' : 'اردو میں دیکھیں'}>
        {s.lang === 'ur' ? 'English' : <span className="urdu">اردو</span>}
      </button>
      <button onClick={() => setState((x) => ({ ...x, settings: { ...x.settings, scale: next[x.settings.scale] } }))}
        className="grid size-11 place-items-center rounded-xl border border-emerald-deep/20 bg-white text-emerald-deep hover:bg-emerald-soft" aria-label={`${t('textSize')}: ${s.scale}`} title={t('textSize')}>
        <Type className="size-5" aria-hidden /><span className="sr-only">{s.scale}</span>
      </button>
      <button onClick={() => setState((x) => ({ ...x, settings: { ...x.settings, hc: !x.settings.hc } }))} aria-pressed={s.hc}
        className={`grid size-11 place-items-center rounded-xl border border-emerald-deep/20 ${s.hc ? 'bg-ink text-white' : 'bg-white text-emerald-deep hover:bg-emerald-soft'}`} aria-label={t('contrast')} title={t('contrast')}>
        <Contrast className="size-5" aria-hidden />
      </button>
    </div>
  );
}

const NAV = [
  { to: '/home', key: 'home', Icon: HomeIcon },
  { to: '/journey', key: 'journey', Icon: Route },
  { to: '/programmes', key: 'programmes', Icon: BookOpen },
  { to: '/demo', key: 'demo', Icon: PlayCircle },
  { to: '/impact', key: 'impact', Icon: BarChart3 },
] as const;

export default function App() {
  const { path, params } = useRoute();
  const lang = useLang();
  const settings = useStore((s) => s.settings);
  const t = useT();
  const [online, setOnline] = useState(navigator.onLine);
  const [ai, setAi] = useState<{ provider: string; model: string } | null | undefined>(undefined);

  useEffect(() => {
    const el = document.documentElement;
    el.lang = lang; el.dir = lang === 'ur' ? 'rtl' : 'ltr';
    el.classList.toggle('hc', settings.hc);
    el.classList.toggle('scale-lg', settings.scale === 'lg');
    el.classList.toggle('scale-xl', settings.scale === 'xl');
  }, [lang, settings.hc, settings.scale]);
  useEffect(() => {
    const on = () => setOnline(true); const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    api.health().then((h) => setAi(h?.ai ?? null));
    api.programmes(); // warm the offline cache
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const page = (() => {
    switch (path) {
      case '/home': return <Home />;
      case '/assist': return <Assist params={params} />;
      case '/document': return <DocumentPage params={params} />;
      case '/resolve': return <Resolve params={params} />;
      case '/journey': return <Journey />;
      case '/programmes': return <Programmes />;
      case '/impact': return <Impact />;
      case '/demo': return <Demo />;
      default: return <Landing ai={ai} />;
    }
  })();

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-lg focus:bg-white focus:p-3">Skip to content</a>
      {!online && (
        <div role="status" className="no-print flex items-center justify-center gap-2 bg-ink px-4 py-2 text-center text-sm text-white">
          <WifiOff className="size-4 shrink-0" aria-hidden /> {t('offline')}
        </div>
      )}
      <header className="no-print sticky top-0 z-30 border-b border-emerald-deep/10 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Logo />
          <nav className="hidden items-center gap-1 xl:flex" aria-label="Main">
            {NAV.map(({ to, key, Icon }) => (
              <a key={to} href={`#${to}`} aria-current={path === to ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-3 font-semibold ${path === to ? 'bg-emerald-soft text-emerald-deep' : 'text-muted hover:text-emerald-deep'}`}>
                <Icon className="size-4" aria-hidden />{t(key)}
              </a>
            ))}
          </nav>
          <A11yControls />
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 xl:pb-12">{page}</main>

      <footer className="no-print border-t border-emerald-deep/10 bg-white/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-3xl">{t('disclaimer')}</p>
          <p className="shrink-0 font-semibold" dir="ltr">
            {ai === undefined ? '…' : ai ? `● ${t('aiOn')} (${ai.provider})` : `○ ${t('aiOff')}`}
          </p>
        </div>
      </footer>

      {/* Mobile bottom navigation with large touch targets */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-emerald-deep/10 bg-white xl:hidden" aria-label="Main mobile">
        {NAV.map(({ to, key, Icon }) => (
          <a key={to} href={`#${to}`} aria-current={path === to ? 'page' : undefined}
            className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold ${path === to ? 'text-emerald-deep' : 'text-muted'}`}>
            <Icon className="size-6" aria-hidden />{t(key)}
          </a>
        ))}
      </nav>
    </div>
  );
}
