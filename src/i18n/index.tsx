import { createContext, useCallback, useEffect, useContext, useMemo, useState, type ReactNode } from 'react';
import { en, type MessageKey } from './en';
import { ja } from './ja';
import { fromISODate } from '../data/dates';

export type Lang = 'en' | 'ja';
const DICTS: Record<Lang, Record<MessageKey, string>> = { en, ja };
const STORAGE_KEY = 'school-run.lang';

type Vars = Record<string, string | number>;

interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: MessageKey, vars?: Vars) => string;
  /** "Mon 14 Dec" / "12月14日(月)" */
  fmtDate: (iso: string, opts?: { long?: boolean }) => string;
  weekdayShort: (weekday: number) => string;
  weekdayLong: (weekday: number) => string;
}

const Ctx = createContext<I18n | null>(null);

function initialLang(): Lang {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
  if (saved === 'en' || saved === 'ja') return saved;
  // First launch: follow the device language (a Japanese phone starts in Japanese).
  const device = typeof navigator !== 'undefined' ? navigator.languages?.[0] ?? navigator.language : '';
  return device?.toLowerCase().startsWith('ja') ? 'ja' : 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = useCallback((l: Lang) => {
    localStorage.setItem(STORAGE_KEY, l);
    document.documentElement.lang = l;
    setLangState(l);
  }, []);

  const value = useMemo<I18n>(() => {
    const dict = DICTS[lang];
    const t = (key: MessageKey, vars?: Vars) => {
      let s = dict[key] ?? en[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
      return s;
    };
    const locale = lang === 'ja' ? 'ja-JP' : 'en-GB';
    const fmtDate = (iso: string, opts?: { long?: boolean }) => {
      const d = fromISODate(iso);
      if (lang === 'ja') {
        const wd = new Intl.DateTimeFormat('ja-JP', { weekday: 'short' }).format(d);
        return `${d.getMonth() + 1}月${d.getDate()}日(${wd})`;
      }
      return new Intl.DateTimeFormat(locale, opts?.long
        ? { weekday: 'long', day: 'numeric', month: 'long' }
        : { weekday: 'short', day: 'numeric', month: 'short' }).format(d);
    };
    // 2024-01-01 was a Monday.
    const wd = (weekday: number, style: 'short' | 'long') =>
      new Intl.DateTimeFormat(locale, { weekday: style }).format(new Date(2024, 0, weekday, 12));
    return { lang, setLang, t, fmtDate, weekdayShort: (w) => wd(w, 'short'), weekdayLong: (w) => wd(w, 'long') };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n must be used inside I18nProvider');
  return v;
}

export type { MessageKey };
