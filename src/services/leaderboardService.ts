import AsyncStorage from '@react-native-async-storage/async-storage';
import { RuleId } from '../engine/types';
import { isSupabaseConfigured, supabase } from './supabase';

export type RankedMode = 'timed' | 'endless';
export type LeaderboardScope = 'all' | 'weekly' | 'season';

export interface LeaderboardEntry {
  id: string;
  userId: string;
  nickname: string;
  rule: RuleId;
  mode: RankedMode;
  score: number;
  streak: number;
  accuracy: number;
  season: string;
  createdAt: string;
}

export interface PersonalStats {
  gamesPlayed: number;
  highestTimed: number;
  highestEndless: number;
}

const LOCAL_SCORES_KEY = '@mahjong_calc_local_scores_v1';

export function getCurrentSeasonId(): string {
  const now = new Date();
  const q = Math.floor(now.getUTCMonth() / 3) + 1;
  return `${now.getUTCFullYear()}-S${q}`;
}

function getWeekStartIso(): string {
  const now = new Date();
  const day = now.getUTCDay();
  const diff = day === 0 ? 6 : day - 1;
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - diff));
  return monday.toISOString();
}

async function readLocalScores(): Promise<LeaderboardEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function submitScore(params: {
  userId?: string;
  nickname?: string;
  rule: RuleId;
  mode: RankedMode;
  score: number;
  streak: number;
  accuracy: number;
}): Promise<{ syncedToCloud: boolean }> {
  const season = getCurrentSeasonId();
  const entry: LeaderboardEntry = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId: params.userId ?? 'guest',
    nickname: params.nickname?.trim() || '本地雀士 / Guest',
    rule: params.rule,
    mode: params.mode,
    score: params.score,
    streak: params.streak,
    accuracy: params.accuracy,
    season,
    createdAt: new Date().toISOString(),
  };

  const existing = await readLocalScores();
  const updated = [entry, ...existing].slice(0, 200);
  await AsyncStorage.setItem(LOCAL_SCORES_KEY, JSON.stringify(updated));

  if (isSupabaseConfigured && supabase && params.userId) {
    const { error } = await supabase.from('scores').insert({
      user_id: params.userId,
      nickname: entry.nickname,
      rule: params.rule,
      mode: params.mode,
      score: params.score,
      streak: params.streak,
      accuracy: params.accuracy,
      season,
    });
    if (!error) {
      return { syncedToCloud: true };
    }
  }

  return { syncedToCloud: false };
}

export async function fetchLeaderboard(
  rule: RuleId,
  mode: RankedMode,
  scope: LeaderboardScope
): Promise<{ entries: LeaderboardEntry[]; isCloud: boolean }> {
  if (isSupabaseConfigured && supabase) {
    let query = supabase
      .from('scores')
      .select('id, user_id, nickname, rule, mode, score, streak, accuracy, season, created_at')
      .eq('rule', rule)
      .eq('mode', mode)
      .order('score', { ascending: false })
      .order('streak', { ascending: false })
      .limit(50);

    if (scope === 'season') {
      query = query.eq('season', getCurrentSeasonId());
    } else if (scope === 'weekly') {
      query = query.gte('created_at', getWeekStartIso());
    }

    const { data, error } = await query;
    if (!error && data) {
      return {
        isCloud: true,
        entries: data.map((row) => ({
          id: String(row.id),
          userId: String(row.user_id),
          nickname: String(row.nickname || 'Player'),
          rule: row.rule as RuleId,
          mode: row.mode as RankedMode,
          score: Number(row.score),
          streak: Number(row.streak),
          accuracy: Number(row.accuracy),
          season: String(row.season),
          createdAt: String(row.created_at),
        })),
      };
    }
  }

  const local = await readLocalScores();
  const season = getCurrentSeasonId();
  const weekStart = getWeekStartIso();

  const filtered = local
    .filter((item) => item.rule === rule && item.mode === mode)
    .filter((item) => {
      if (scope === 'season') return item.season === season;
      if (scope === 'weekly') return item.createdAt >= weekStart;
      return true;
    })
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : b.streak - a.streak))
    .slice(0, 50);

  return { entries: filtered, isCloud: false };
}

export async function fetchPersonalStats(userId?: string): Promise<PersonalStats> {
  if (isSupabaseConfigured && supabase && userId) {
    const { data, error } = await supabase
      .from('scores')
      .select('mode, score')
      .eq('user_id', userId);
    if (!error && data) {
      let highestTimed = 0;
      let highestEndless = 0;
      for (const row of data) {
        if (row.mode === 'timed' && row.score > highestTimed) highestTimed = row.score;
        if (row.mode === 'endless' && row.score > highestEndless) highestEndless = row.score;
      }
      return {
        gamesPlayed: data.length,
        highestTimed,
        highestEndless,
      };
    }
  }

  const local = await readLocalScores();
  let highestTimed = 0;
  let highestEndless = 0;
  for (const row of local) {
    if (row.mode === 'timed' && row.score > highestTimed) highestTimed = row.score;
    if (row.mode === 'endless' && row.score > highestEndless) highestEndless = row.score;
  }
  return {
    gamesPlayed: local.length,
    highestTimed,
    highestEndless,
  };
}
