import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { RuleId } from '../engine/types';
import { Language, TRANSLATIONS } from '../i18n/translations';
import { isSupabaseConfigured, supabase } from '../services/supabase';

export interface AuthUser {
  id: string;
  email: string;
  nickname: string;
}

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  t: (typeof TRANSLATIONS)['zh'] | (typeof TRANSLATIONS)['zh-TW'] | (typeof TRANSLATIONS)['en'];
  selectedRule: RuleId;
  setSelectedRule: (r: RuleId) => void;
  user: AuthUser | null;
  authLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, nickname: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
}

const PREFS_KEY = '@mahjong_calc_prefs_v1';

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>('zh-TW');
  const [selectedRule, setSelectedRuleState] = useState<RuleId>('riichi');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(PREFS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.lang === 'zh' || parsed.lang === 'zh-TW' || parsed.lang === 'en') {
            setLangState(parsed.lang);
          }
          if (parsed.selectedRule) setSelectedRuleState(parsed.selectedRule as RuleId);
        }
      } catch {
        // ignore
      }

      if (isSupabaseConfigured && supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          const u = data.session?.user;
          if (u) {
            setUser({
              id: u.id,
              email: u.email ?? '',
              nickname: (u.user_metadata?.nickname as string) || u.email?.split('@')[0] || 'Player',
            });
          }
        } catch {
          // ignore
        }
      }
      setAuthLoading(false);
    })();

    if (isSupabaseConfigured && supabase) {
      const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
        const u = session?.user;
        if (u) {
          setUser({
            id: u.id,
            email: u.email ?? '',
            nickname: (u.user_metadata?.nickname as string) || u.email?.split('@')[0] || 'Player',
          });
        } else {
          setUser(null);
        }
      });
      return () => sub.subscription.unsubscribe();
    }
  }, []);

  const persistPrefs = async (nextLang: Language, nextRule: RuleId) => {
    try {
      await AsyncStorage.setItem(PREFS_KEY, JSON.stringify({ lang: nextLang, selectedRule: nextRule }));
    } catch {
      // ignore
    }
  };

  const setLang = (l: Language) => {
    setLangState(l);
    persistPrefs(l, selectedRule);
  };

  const setSelectedRule = (r: RuleId) => {
    setSelectedRuleState(r);
    persistPrefs(lang, r);
  };

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        error:
          lang === 'zh'
            ? '尚未配置 Supabase，请先在 .env 中填写 URL 与 Key。'
            : lang === 'zh-TW'
              ? '尚未設定 Supabase，請先在 .env 中填寫 URL 與 Key。'
              : 'Supabase not configured.',
      };
    }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { error: error.message };
    return {};
  };

  const signUp = async (email: string, password: string, nickname: string) => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        error:
          lang === 'zh'
            ? '尚未配置 Supabase，请先在 .env 中填写 URL 与 Key。'
            : lang === 'zh-TW'
              ? '尚未設定 Supabase，請先在 .env 中填寫 URL 與 Key。'
              : 'Supabase not configured.',
      };
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { nickname: nickname.trim() || email.split('@')[0] } },
    });
    if (error) return { error: error.message };
    if (data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        nickname: nickname.trim() || email.split('@')[0],
      });
    }
    return {};
  };

  const signOut = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t: TRANSLATIONS[lang],
        selectedRule,
        setSelectedRule,
        user,
        authLoading,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
