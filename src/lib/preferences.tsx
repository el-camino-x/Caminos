import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type Language = 'id' | 'en';
export type ThemeMode = 'classic' | 'pink';
export type NavTabId =
  | 'home'
  | 'photos'
  | 'savings'
  | 'calendar'
  | 'calculator'
  | 'notepad'
  | 'links'
  | 'movies'
  | 'rates';

export const DEFAULT_NAV_ORDER: NavTabId[] = [
  'home',
  'photos',
  'savings',
  'calendar',
  'calculator',
  'notepad',
  'links',
  'movies',
  'rates',
];

const STORAGE_LANG_KEY = 'caminos_lang';
const STORAGE_THEME_KEY = 'caminos_theme';
const STORAGE_NAV_ORDER_KEY = 'caminos_nav_order';

function normalizeNavOrder(raw: unknown): NavTabId[] {
  const validSet = new Set<string>(DEFAULT_NAV_ORDER);
  const seen = new Set<NavTabId>();
  const result: NavTabId[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && validSet.has(item) && !seen.has(item as NavTabId)) {
        seen.add(item as NavTabId);
        result.push(item as NavTabId);
      }
    }
  }
  for (const fallback of DEFAULT_NAV_ORDER) {
    if (!seen.has(fallback)) {
      result.push(fallback);
    }
  }
  return result;
}

function readStoredLanguage(): Language {
  try {
    const raw = window.localStorage.getItem(STORAGE_LANG_KEY);
    return raw === 'en' ? 'en' : 'id';
  } catch {
    return 'id';
  }
}

function readStoredTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_THEME_KEY);
    return raw === 'pink' ? 'pink' : 'classic';
  } catch {
    return 'classic';
  }
}

function readStoredNavOrder(): NavTabId[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_NAV_ORDER_KEY);
    if (!raw) return [...DEFAULT_NAV_ORDER];
    return normalizeNavOrder(JSON.parse(raw));
  } catch {
    return [...DEFAULT_NAV_ORDER];
  }
}

interface PreferencesContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  navOrder: NavTabId[];
  setNavOrder: (next: NavTabId[]) => void;
  resetNavOrder: () => void;
  hydratePreferences: (partial: {
    language?: Language;
    theme?: ThemeMode;
    navOrder?: unknown;
  }) => void;
  prefsVersion: number;
  tr: (idText: string, enText: string) => string;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => readStoredLanguage());
  const [theme, setThemeState] = useState<ThemeMode>(() => readStoredTheme());
  const [navOrder, setNavOrderState] = useState<NavTabId[]>(() => readStoredNavOrder());
  const [prefsVersion, setPrefsVersion] = useState(0);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(STORAGE_LANG_KEY, language);
    } catch {
      // Storage unavailable
    }
  }, [language]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Storage unavailable
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_NAV_ORDER_KEY, JSON.stringify(navOrder));
    } catch {
      // Storage unavailable
    }
  }, [navOrder]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState((prev) => {
      if (prev === lang) return prev;
      setPrefsVersion((v) => v + 1);
      return lang;
    });
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState((prev) => {
      if (prev === mode) return prev;
      setPrefsVersion((v) => v + 1);
      return mode;
    });
  }, []);

  const setNavOrder = useCallback((next: NavTabId[]) => {
    const normalized = normalizeNavOrder(next);
    setNavOrderState((prev) => {
      if (prev.length === normalized.length && prev.every((id, i) => id === normalized[i])) {
        return prev;
      }
      setPrefsVersion((v) => v + 1);
      return normalized;
    });
  }, []);

  const resetNavOrder = useCallback(() => {
    setNavOrderState((prev) => {
      if (prev.every((id, i) => id === DEFAULT_NAV_ORDER[i])) return prev;
      setPrefsVersion((v) => v + 1);
      return [...DEFAULT_NAV_ORDER];
    });
  }, []);

  const hydratePreferences = useCallback(
    (partial: { language?: Language; theme?: ThemeMode; navOrder?: unknown }) => {
      if (partial.language === 'id' || partial.language === 'en') {
        setLanguageState(partial.language);
      }
      if (partial.theme === 'classic' || partial.theme === 'pink') {
        setThemeState(partial.theme);
      }
      if (Array.isArray(partial.navOrder)) {
        setNavOrderState(normalizeNavOrder(partial.navOrder));
      }
    },
    []
  );

  const tr = useCallback(
    (idText: string, enText: string) => (language === 'en' ? enText : idText),
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      theme,
      setTheme,
      navOrder,
      setNavOrder,
      resetNavOrder,
      hydratePreferences,
      prefsVersion,
      tr,
    }),
    [
      language,
      setLanguage,
      theme,
      setTheme,
      navOrder,
      setNavOrder,
      resetNavOrder,
      hydratePreferences,
      prefsVersion,
      tr,
    ]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
}
