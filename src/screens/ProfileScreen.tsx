import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { RuleSelector } from '../components/RuleSelector';
import { useApp } from '../context/AppContext';
import { fetchPersonalStats, PersonalStats } from '../services/leaderboardService';
import { isSupabaseConfigured } from '../services/supabase';
import { THEME } from '../theme/theme';
import { showNotice } from '../utils/notice';

export function ProfileScreen() {
  const { lang, setLang, t, selectedRule, setSelectedRule, user, signIn, signUp, signOut } = useApp();

  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [stats, setStats] = useState<PersonalStats>({
    gamesPlayed: 0,
    highestTimed: 0,
    highestEndless: 0,
  });

  useEffect(() => {
    fetchPersonalStats(user?.id).then(setStats);
  }, [user]);

  const handleAuth = async () => {
    if (!email.trim() || !password) return;
    setSubmitting(true);
    try {
      const res = isRegister
        ? await signUp(email, password, nickname)
        : await signIn(email, password);
      if (res.error) {
        showNotice(
          lang === 'zh' ? '认证提示' : lang === 'zh-TW' ? '認證提示' : 'Auth Notice',
          res.error
        );
      } else if (isRegister) {
        showNotice(
          lang === 'zh' ? '注册成功' : lang === 'zh-TW' ? '註冊成功' : 'Account Created',
          lang === 'zh'
            ? '欢迎加入雀神排行榜！'
            : lang === 'zh-TW'
              ? '歡迎加入雀神排行榜！'
              : 'Welcome to Mahjong Calc!'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{t.profile.title}</Text>

      {/* Cloud Status Pill */}
      <View style={[styles.statusBadge, isSupabaseConfigured ? styles.statusOk : styles.statusWarn]}>
        <Text style={styles.statusText}>
          {isSupabaseConfigured ? `☁️ ${t.profile.cloudConnected}` : `💾 ${t.profile.cloudNotConfigured}`}
        </Text>
      </View>

      {/* Personal Stats */}
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>{t.profile.personalStats}</Text>
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>{stats.gamesPlayed}</Text>
            <Text style={styles.statLbl}>{t.profile.gamesPlayed}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>{stats.highestTimed}</Text>
            <Text style={styles.statLbl}>{t.profile.highestTimed}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>{stats.highestEndless}</Text>
            <Text style={styles.statLbl}>{t.profile.highestEndless}</Text>
          </View>
        </View>
      </View>

      {/* Auth Panel */}
      <View style={styles.panel}>
        {user ? (
          <View style={{ gap: 10 }}>
            <Text style={styles.userName}>🀄 {user.nickname}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>
            <TouchableOpacity style={styles.outlineBtn} onPress={signOut}>
              <Text style={styles.outlineBtnText}>{t.profile.signOut}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <View style={styles.authTabs}>
              <TouchableOpacity
                style={[styles.authTab, !isRegister && styles.authTabActive]}
                onPress={() => setIsRegister(false)}
              >
                <Text style={[styles.authTabText, !isRegister && styles.authTabTextActive]}>
                  {t.profile.signIn}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.authTab, isRegister && styles.authTabActive]}
                onPress={() => setIsRegister(true)}
              >
                <Text style={[styles.authTabText, isRegister && styles.authTabTextActive]}>
                  {t.profile.signUp}
                </Text>
              </TouchableOpacity>
            </View>

            {isRegister && (
              <TextInput
                style={styles.input}
                placeholder={t.profile.nickname}
                placeholderTextColor={THEME.textMuted}
                value={nickname}
                onChangeText={setNickname}
              />
            )}
            <TextInput
              style={styles.input}
              placeholder={t.profile.email}
              placeholderTextColor={THEME.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              style={styles.input}
              placeholder={t.profile.password}
              placeholderTextColor={THEME.textMuted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleAuth} disabled={submitting}>
              {submitting ? (
                <ActivityIndicator color={THEME.bgDeep} />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {isRegister ? t.profile.signUp : t.profile.signIn}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Language & Default Rule */}
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>{t.profile.language}</Text>
        <View style={styles.langRow}>
          <TouchableOpacity
            style={[styles.langBtn, lang === 'zh' && styles.langBtnActive]}
            onPress={() => setLang('zh')}
          >
            <Text style={[styles.langText, lang === 'zh' && styles.langTextActive]}>简体中文</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.langBtn, lang === 'zh-TW' && styles.langBtnActive]}
            onPress={() => setLang('zh-TW')}
          >
            <Text style={[styles.langText, lang === 'zh-TW' && styles.langTextActive]}>繁體中文</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.langBtn, lang === 'en' && styles.langBtnActive]}
            onPress={() => setLang('en')}
          >
            <Text style={[styles.langText, lang === 'en' && styles.langTextActive]}>English</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>{t.profile.defaultRule}</Text>
        <RuleSelector selectedRule={selectedRule} onSelect={setSelectedRule} lang={lang} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bgTable },
  content: { padding: 14, paddingBottom: 32, gap: 12 },
  title: { color: THEME.textPrimary, fontSize: 20, fontWeight: '800' },
  statusBadge: { padding: 10, borderRadius: 10, borderWidth: 1 },
  statusOk: { backgroundColor: THEME.successBg, borderColor: THEME.success },
  statusWarn: { backgroundColor: THEME.bgFelt, borderColor: THEME.goldMuted },
  statusText: { color: THEME.textPrimary, fontSize: 12, fontWeight: '700' },
  panel: {
    backgroundColor: THEME.bgFelt,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
    gap: 10,
  },
  panelTitle: { color: THEME.textPrimary, fontSize: 14, fontWeight: '800' },
  statsRow: { flexDirection: 'row', gap: 8 },
  statCard: {
    flex: 1,
    backgroundColor: THEME.bgDeep,
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
  },
  statVal: { color: THEME.goldBright, fontSize: 18, fontWeight: '900' },
  statLbl: { color: THEME.textMuted, fontSize: 11, marginTop: 2, textAlign: 'center' },
  userName: { color: THEME.goldBright, fontSize: 18, fontWeight: '800' },
  userEmail: { color: THEME.textSecondary, fontSize: 13 },
  authTabs: { flexDirection: 'row', gap: 8 },
  authTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: THEME.bgDeep,
    alignItems: 'center',
  },
  authTabActive: { borderWidth: 1, borderColor: THEME.gold, backgroundColor: THEME.goldSoftBg },
  authTabText: { color: THEME.textMuted, fontSize: 13, fontWeight: '700' },
  authTabTextActive: { color: THEME.goldBright },
  input: {
    backgroundColor: THEME.bgDeep,
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: THEME.textPrimary,
    fontSize: 14,
  },
  primaryBtn: {
    backgroundColor: THEME.gold,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: THEME.bgDeep, fontSize: 14, fontWeight: '900' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: THEME.danger,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  outlineBtnText: { color: THEME.danger, fontSize: 13, fontWeight: '800' },
  langRow: { flexDirection: 'row', gap: 10 },
  langBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: THEME.bgDeep,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
  },
  langBtnActive: { borderColor: THEME.gold, backgroundColor: THEME.goldSoftBg },
  langText: { color: THEME.textSecondary, fontSize: 13, fontWeight: '700' },
  langTextActive: { color: THEME.goldBright },
});
