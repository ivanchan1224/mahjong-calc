import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { RuleSelector } from '../components/RuleSelector';
import { useApp } from '../context/AppContext';
import {
  fetchLeaderboard,
  getCurrentSeasonId,
  LeaderboardEntry,
  LeaderboardScope,
  RankedMode,
} from '../services/leaderboardService';
import { THEME } from '../theme/theme';

export function LeaderboardScreen() {
  const { lang, t, selectedRule, setSelectedRule } = useApp();
  const [mode, setMode] = useState<RankedMode>('timed');
  const [scope, setScope] = useState<LeaderboardScope>('season');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [isCloud, setIsCloud] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchLeaderboard(selectedRule, mode, scope);
      setEntries(res.entries);
      setIsCloud(res.isCloud);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedRule, mode, scope]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
          tintColor={THEME.goldBright}
        />
      }
    >
      <View style={styles.headerRow}>
        <Text style={styles.title}>{t.leaderboard.title}</Text>
        <Text style={styles.seasonTag}>{getCurrentSeasonId()}</Text>
      </View>

      <RuleSelector selectedRule={selectedRule} onSelect={setSelectedRule} lang={lang} />

      {/* Mode Tabs */}
      <View style={styles.segmentRow}>
        {(['timed', 'endless'] as RankedMode[]).map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.segmentBtn, mode === m && styles.segmentBtnActive]}
            onPress={() => setMode(m)}
          >
            <Text style={[styles.segmentText, mode === m && styles.segmentTextActive]}>
              {m === 'timed' ? t.leaderboard.timed : t.leaderboard.endless}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Scope Tabs */}
      <View style={styles.scopeRow}>
        {(['season', 'weekly', 'all'] as LeaderboardScope[]).map((s) => {
          const label =
            s === 'season'
              ? t.leaderboard.season
              : s === 'weekly'
                ? t.leaderboard.weekly
                : t.leaderboard.globalAll;
          return (
            <TouchableOpacity
              key={s}
              style={[styles.scopePill, scope === s && styles.scopePillActive]}
              onPress={() => setScope(s)}
            >
              <Text style={[styles.scopeText, scope === s && styles.scopeTextActive]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {!isCloud && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>{t.leaderboard.localBanner}</Text>
        </View>
      )}

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={THEME.goldBright} size="large" />
        </View>
      ) : entries.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>{t.leaderboard.empty}</Text>
        </View>
      ) : (
        <View style={styles.listCard}>
          <View style={styles.tableHeader}>
            <Text style={[styles.th, { width: 40 }]}>{t.leaderboard.rank}</Text>
            <Text style={[styles.th, { flex: 1 }]}>{t.leaderboard.player}</Text>
            <Text style={[styles.th, { width: 64, textAlign: 'right' }]}>{t.leaderboard.streak}</Text>
            <Text style={[styles.th, { width: 76, textAlign: 'right' }]}>{t.leaderboard.score}</Text>
          </View>
          {entries.map((item, idx) => {
            const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`;
            return (
              <View key={item.id} style={[styles.row, idx < 3 && styles.topRow]}>
                <Text style={styles.rankCol}>{medal}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.playerName} numberOfLines={1}>
                    {item.nickname}
                  </Text>
                  <Text style={styles.playerMeta}>
                    {item.accuracy}% · {item.createdAt.slice(0, 10)}
                  </Text>
                </View>
                <Text style={styles.streakCol}>🔥 {item.streak}</Text>
                <Text style={styles.scoreCol}>{item.score}</Text>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bgTable },
  content: { padding: 14, paddingBottom: 32, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: THEME.textPrimary, fontSize: 20, fontWeight: '800' },
  seasonTag: {
    color: THEME.goldBright,
    backgroundColor: THEME.goldSoftBg,
    borderColor: THEME.gold,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    fontSize: 12,
    fontWeight: '700',
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: THEME.bgDeep,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  segmentBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  segmentBtnActive: {
    backgroundColor: THEME.bgFeltElevated,
    borderWidth: 1,
    borderColor: THEME.gold,
  },
  segmentText: { color: THEME.textMuted, fontSize: 13, fontWeight: '700' },
  segmentTextActive: { color: THEME.goldBright },
  scopeRow: { flexDirection: 'row', gap: 8 },
  scopePill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: THEME.bgFelt,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
  },
  scopePillActive: { borderColor: THEME.gold, backgroundColor: THEME.goldSoftBg },
  scopeText: { color: THEME.textSecondary, fontSize: 12, fontWeight: '700' },
  scopeTextActive: { color: THEME.goldBright },
  offlineBanner: {
    backgroundColor: THEME.warningBg,
    borderColor: THEME.warning,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  offlineText: { color: THEME.warning, fontSize: 12, fontWeight: '600' },
  centerBox: { paddingVertical: 40, alignItems: 'center' },
  emptyCard: {
    backgroundColor: THEME.bgFelt,
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
  },
  emptyText: { color: THEME.textSecondary, fontSize: 14 },
  listCard: {
    backgroundColor: THEME.bgFelt,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.goldMuted,
    gap: 6,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: THEME.borderSubtle,
  },
  th: { color: THEME.textMuted, fontSize: 11, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: THEME.borderSubtle,
  },
  topRow: { backgroundColor: 'rgba(212, 175, 55, 0.06)', borderRadius: 8, paddingHorizontal: 4 },
  rankCol: { width: 40, color: THEME.goldBright, fontSize: 15, fontWeight: '900' },
  playerName: { color: THEME.textPrimary, fontSize: 14, fontWeight: '700' },
  playerMeta: { color: THEME.textMuted, fontSize: 11 },
  streakCol: { width: 64, textAlign: 'right', color: THEME.textSecondary, fontSize: 13, fontWeight: '700' },
  scoreCol: { width: 76, textAlign: 'right', color: THEME.goldBright, fontSize: 15, fontWeight: '900' },
});
