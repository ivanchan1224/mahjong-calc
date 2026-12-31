import React, { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MahjongTile } from '../components/MahjongTile';
import { HandLayoutMode, MovableHandBoard } from '../components/MovableHandBoard';
import { RuleSelector } from '../components/RuleSelector';
import { TilePickerGrid } from '../components/TilePickerGrid';
import { useApp } from '../context/AppContext';
import { generatePracticeQuestion } from '../engine/generator';
import { getRuleShortName } from '../engine/rules';
import { getTileLabel, sortTiles } from '../engine/tiles';
import { Difficulty, PracticeQuestion, TileCode } from '../engine/types';
import { RankedMode, submitScore } from '../services/leaderboardService';
import { THEME } from '../theme/theme';

type PracticeMode = 'free' | RankedMode;

export function PracticeScreen() {
  const { lang, t, selectedRule, setSelectedRule, user } = useApp();

  const [mode, setMode] = useState<PracticeMode>('free');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [question, setQuestion] = useState<PracticeQuestion>(() =>
    generatePracticeQuestion(selectedRule, 'medium')
  );
  const [displayHand, setDisplayHand] = useState<TileCode[]>(() => question.hand);
  const [handLayout, setHandLayout] = useState<HandLayoutMode>('wrap');
  const [isDraggingTile, setIsDraggingTile] = useState(false);
  const [selectedWaits, setSelectedWaits] = useState<TileCode[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  // Ranked run state
  const [runActive, setRunActive] = useState(false);
  const [runFinished, setRunFinished] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [attemptsCount, setAttemptsCount] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeLeft, setTimeLeft] = useState(60);
  const [syncedToCloud, setSyncedToCloud] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const nextQuestion = (rule = selectedRule, diff = difficulty) => {
    const nextQ = generatePracticeQuestion(rule, diff);
    setQuestion(nextQ);
    setDisplayHand(nextQ.hand);
    setSelectedWaits([]);
    setSubmitted(false);
    setIsCorrect(false);
  };

  // Refresh free question when rule or difficulty changes while not in active ranked run
  useEffect(() => {
    if (!runActive) {
      nextQuestion(selectedRule, difficulty);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRule, difficulty]);

  // Countdown timer for 60s Blitz
  useEffect(() => {
    if (runActive && mode === 'timed') {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            if (timerRef.current) clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }
  }, [runActive, mode]);

  // Finish timed run when timeLeft reaches 0
  useEffect(() => {
    if (runActive && mode === 'timed' && timeLeft === 0) {
      finishRun(score, bestStreak, solvedCount, attemptsCount);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, runActive, mode]);

  const startRankedRun = () => {
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setSolvedCount(0);
    setAttemptsCount(0);
    setLives(3);
    setTimeLeft(60);
    setRunFinished(false);
    setSyncedToCloud(false);
    setRunActive(true);
    nextQuestion(selectedRule, difficulty);
  };

  const finishRun = async (
    finalScore: number,
    finalBestStreak: number,
    finalSolved: number,
    finalAttempts: number
  ) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setRunActive(false);
    setRunFinished(true);
    if (mode !== 'free') {
      const accuracy = finalAttempts > 0 ? Math.round((finalSolved / finalAttempts) * 100) : 0;
      const res = await submitScore({
        userId: user?.id,
        nickname: user?.nickname,
        rule: selectedRule,
        mode,
        score: finalScore,
        streak: finalBestStreak,
        accuracy,
      });
      setSyncedToCloud(res.syncedToCloud);
    }
  };

  const handleModeChange = (nextMode: PracticeMode) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setMode(nextMode);
    setRunActive(false);
    setRunFinished(false);
    nextQuestion(selectedRule, difficulty);
  };

  const toggleWaitTile = (tile: TileCode) => {
    if (submitted) return;
    setSelectedWaits((prev) =>
      prev.includes(tile) ? prev.filter((item) => item !== tile) : sortTiles([...prev, tile])
    );
  };

  const handleSubmit = () => {
    if (submitted || selectedWaits.length === 0) return;

    const trueSet = new Set(question.waits.map((w) => w.tile));
    const userSet = new Set(selectedWaits);
    const exactMatch =
      trueSet.size === userSet.size && Array.from(trueSet).every((tile) => userSet.has(tile));

    setSubmitted(true);
    setIsCorrect(exactMatch);

    if (mode !== 'free' && runActive) {
      const nextAttempts = attemptsCount + 1;
      setAttemptsCount(nextAttempts);

      if (exactMatch) {
        const nextStreak = streak + 1;
        const nextBest = Math.max(bestStreak, nextStreak);
        const diffBonus = difficulty === 'hard' ? 120 : difficulty === 'medium' ? 50 : 0;
        const nextScore = score + 100 + (nextStreak - 1) * 25 + diffBonus;
        const nextSolved = solvedCount + 1;
        setStreak(nextStreak);
        setBestStreak(nextBest);
        setScore(nextScore);
        setSolvedCount(nextSolved);
      } else {
        setStreak(0);
        if (mode === 'endless') {
          const nextLives = lives - 1;
          setLives(nextLives);
          if (nextLives <= 0) {
            finishRun(score, bestStreak, solvedCount, nextAttempts);
          }
        }
      }
    }
  };

  const trueWaitTiles = new Set(question.waits.map((w) => w.tile));
  const firstDecomp = question.waits[0]?.decompositions[0];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      scrollEnabled={!isDraggingTile}
    >
      <View style={styles.headerRow}>
        <Text style={styles.title}>{t.practice.title}</Text>
        <Text style={styles.ruleBadge}>{getRuleShortName(selectedRule, lang)}</Text>
      </View>

      {/* Rule Switcher (locked while ranked run is active) */}
      {!runActive && (
        <RuleSelector selectedRule={selectedRule} onSelect={setSelectedRule} lang={lang} />
      )}

      {/* Mode Switcher */}
      <View style={styles.segmentRow}>
        {(['free', 'timed', 'endless'] as PracticeMode[]).map((m) => {
          const active = mode === m;
          const label =
            m === 'free'
              ? t.practice.freeMode
              : m === 'timed'
                ? t.practice.timedMode
                : t.practice.endlessMode;
          return (
            <TouchableOpacity
              key={m}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              onPress={() => handleModeChange(m)}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Difficulty Switcher */}
      {!runActive && (
        <View style={styles.diffRow}>
          {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => {
            const active = difficulty === d;
            return (
              <TouchableOpacity
                key={d}
                style={[styles.diffPill, active && styles.diffPillActive]}
                onPress={() => setDifficulty(d)}
              >
                <Text style={[styles.diffText, active && styles.diffTextActive]}>{t.common[d]}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Start Gate for Ranked Modes */}
      {mode !== 'free' && !runActive && !runFinished && (
        <View style={styles.startCard}>
          <Text style={styles.startTitle}>
            {mode === 'timed' ? t.practice.timedMode : t.practice.endlessMode}
          </Text>
          <Text style={styles.startDesc}>
            {mode === 'timed' ? t.practice.timedDesc : t.practice.endlessDesc}
          </Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={startRankedRun}>
            <Text style={styles.primaryBtnText}>{t.practice.startRun}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Run Finished Summary Card */}
      {mode !== 'free' && runFinished && (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{t.practice.runFinished}</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{score}</Text>
              <Text style={styles.statLabel}>{t.practice.finalScore}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{solvedCount}</Text>
              <Text style={styles.statLabel}>{t.practice.solvedCount}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{bestStreak}</Text>
              <Text style={styles.statLabel}>{t.practice.bestStreak}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>
                {attemptsCount > 0 ? Math.round((solvedCount / attemptsCount) * 100) : 0}%
              </Text>
              <Text style={styles.statLabel}>{t.practice.accuracy}</Text>
            </View>
          </View>
          <Text style={styles.syncNote}>
            {syncedToCloud ? t.practice.scoreSaved : t.practice.scoreSavedLocal}
          </Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={startRankedRun}>
            <Text style={styles.primaryBtnText}>{t.practice.playAgain}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Active Gameplay Area */}
      {(mode === 'free' || runActive) && (
        <>
          {/* Ranked HUD */}
          {runActive && (
            <View style={styles.hudBar}>
              <View style={styles.hudItem}>
                <Text style={styles.hudLabel}>{t.leaderboard.score}</Text>
                <Text style={styles.hudValue}>{score}</Text>
              </View>
              <View style={styles.hudItem}>
                <Text style={styles.hudLabel}>{t.common.streak}</Text>
                <Text style={styles.hudValue}>🔥 {streak}</Text>
              </View>
              {mode === 'timed' ? (
                <View style={styles.hudItem}>
                  <Text style={styles.hudLabel}>{t.common.timeLeft}</Text>
                  <Text style={[styles.hudValue, timeLeft <= 10 && { color: THEME.danger }]}>
                    {timeLeft}s
                  </Text>
                </View>
              ) : (
                <View style={styles.hudItem}>
                  <Text style={styles.hudLabel}>{t.common.lives}</Text>
                  <Text style={styles.hudValue}>
                    {'♥'.repeat(lives)}
                    {'♡'.repeat(Math.max(0, 3 - lives))}
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Movable Hand Board */}
          <MovableHandBoard
            tiles={displayHand}
            onReorder={setDisplayHand}
            onSortReset={() => setDisplayHand(sortTiles(displayHand))}
            onDragActiveChange={setIsDraggingTile}
            metaLabel={`${displayHand.length} ${t.common.tiles} · ${t.common[question.difficulty]}`}
            layoutMode={handLayout}
            onToggleLayout={() => setHandLayout((m) => (m === 'wrap' ? 'single' : 'wrap'))}
            labels={{
              singleRow: t.practice.singleRow,
              twoRows: t.practice.twoRows,
              sortHand: t.practice.sortHand,
              moveHint: t.practice.moveHint,
              moveLeft: t.practice.moveLeft,
              moveRight: t.practice.moveRight,
            }}
          />

          {/* Selected Waits Tray */}
          <View style={styles.selectionTray}>
            <View style={styles.selectionHeader}>
              <Text style={styles.promptText}>
                {t.practice.selectedCount} ({selectedWaits.length})
              </Text>
              {!submitted && selectedWaits.length > 0 && (
                <TouchableOpacity onPress={() => setSelectedWaits([])}>
                  <Text style={styles.clearLink}>{t.common.clear}</Text>
                </TouchableOpacity>
              )}
            </View>
            {selectedWaits.length > 0 ? (
              <View style={styles.selectedRow}>
                {selectedWaits.map((tile) => {
                  const highlight = submitted
                    ? trueWaitTiles.has(tile)
                      ? 'green'
                      : 'red'
                    : 'gold';
                  return (
                    <MahjongTile
                      key={tile}
                      tile={tile}
                      size="sm"
                      highlight={highlight}
                      onPress={() => toggleWaitTile(tile)}
                    />
                  );
                })}
              </View>
            ) : (
              <Text style={styles.hintSub}>{t.practice.selectAllWaits}</Text>
            )}
          </View>

          {/* Submit / Next Action */}
          {!submitted ? (
            <TouchableOpacity
              style={[styles.primaryBtn, selectedWaits.length === 0 && styles.primaryBtnDisabled]}
              onPress={handleSubmit}
              disabled={selectedWaits.length === 0}
            >
              <Text style={styles.primaryBtnText}>{t.common.submit}</Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.feedbackCard, isCorrect ? styles.feedbackOk : styles.feedbackBad]}>
              <Text style={[styles.feedbackTitle, { color: isCorrect ? THEME.success : THEME.danger }]}>
                {isCorrect ? `✓ ${t.practice.perfect}` : `✕ ${t.practice.wrong}`}
              </Text>
              <Text style={styles.feedbackSub}>
                {t.practice.correctWaitsAre} ({question.waits.length}) · {t.practice.totalLive}:{' '}
                {question.totalRemaining}
              </Text>
              <View style={styles.waitsRow}>
                {question.waits.map((w) => (
                  <View key={w.tile} style={styles.waitChip}>
                    <MahjongTile
                      tile={w.tile}
                      size="sm"
                      highlight="green"
                      badge={`${t.common.remaining}${w.remaining}`}
                    />
                    <Text style={styles.waitKindText}>
                      {w.waitKinds.map((k) => t.practice.waitKinds[k]).join('/')}
                    </Text>
                  </View>
                ))}
              </View>

              {firstDecomp && (
                <View style={styles.decompBox}>
                  <Text style={styles.decompTitle}>
                    {t.practice.decompositionTitle} ({getTileLabel(question.waits[0].tile, lang)}):
                  </Text>
                  <Text style={styles.decompText}>
                    {firstDecomp.melds
                      .map((m) => `[${m.map((x) => getTileLabel(x, lang)).join(' ')}]`)
                      .join('  ')}{' '}
                    + ({firstDecomp.pair.map((x) => getTileLabel(x, lang)).join(' ')})
                  </Text>
                </View>
              )}

              <TouchableOpacity style={styles.nextBtn} onPress={() => nextQuestion()}>
                <Text style={styles.nextBtnText}>{t.common.nextQuestion} →</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Tile Picker Pool */}
          <View style={styles.poolWrapper}>
            <TilePickerGrid
              rule={selectedRule}
              lang={lang}
              selectedTiles={selectedWaits}
              size="sm"
              onTilePress={toggleWaitTile}
            />
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bgTable },
  content: { padding: 14, paddingBottom: 32, gap: 12 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { color: THEME.textPrimary, fontSize: 20, fontWeight: '800' },
  ruleBadge: {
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
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: THEME.bgFeltElevated,
    borderWidth: 1,
    borderColor: THEME.gold,
  },
  segmentText: { color: THEME.textMuted, fontSize: 12, fontWeight: '700' },
  segmentTextActive: { color: THEME.goldBright },
  diffRow: { flexDirection: 'row', gap: 8 },
  diffPill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: THEME.bgFelt,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
  },
  diffPillActive: { borderColor: THEME.gold, backgroundColor: THEME.goldSoftBg },
  diffText: { color: THEME.textSecondary, fontSize: 12, fontWeight: '700' },
  diffTextActive: { color: THEME.goldBright },
  startCard: {
    backgroundColor: THEME.bgFelt,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: THEME.goldMuted,
    alignItems: 'center',
    gap: 12,
  },
  startTitle: { color: THEME.goldBright, fontSize: 18, fontWeight: '800' },
  startDesc: { color: THEME.textSecondary, fontSize: 13, textAlign: 'center' },
  summaryCard: {
    backgroundColor: THEME.bgFelt,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: THEME.gold,
    gap: 14,
  },
  summaryTitle: { color: THEME.goldBright, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statBox: {
    width: '48%',
    backgroundColor: THEME.bgDeep,
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
  },
  statValue: { color: THEME.textPrimary, fontSize: 20, fontWeight: '900' },
  statLabel: { color: THEME.textMuted, fontSize: 11, marginTop: 2 },
  syncNote: { color: THEME.textSecondary, fontSize: 12, textAlign: 'center' },
  hudBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: THEME.bgDeep,
    borderRadius: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: THEME.goldMuted,
  },
  hudItem: { alignItems: 'center' },
  hudLabel: { color: THEME.textMuted, fontSize: 11, fontWeight: '600' },
  hudValue: { color: THEME.goldBright, fontSize: 17, fontWeight: '900', marginTop: 2 },
  handBoard: {
    backgroundColor: THEME.bgFelt,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.goldMuted,
    gap: 8,
  },
  boardMeta: { color: THEME.textMuted, fontSize: 11, fontWeight: '700' },
  handRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    justifyContent: 'center',
  },
  selectionTray: {
    backgroundColor: THEME.bgFelt,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
    gap: 8,
  },
  selectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  promptText: { color: THEME.textPrimary, fontSize: 13, fontWeight: '700' },
  clearLink: { color: THEME.goldBright, fontSize: 12, fontWeight: '700' },
  selectedRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  hintSub: { color: THEME.textMuted, fontSize: 12 },
  primaryBtn: {
    backgroundColor: THEME.gold,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    width: '100%',
  },
  primaryBtnDisabled: { opacity: 0.45 },
  primaryBtnText: { color: THEME.bgDeep, fontSize: 15, fontWeight: '900' },
  feedbackCard: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    gap: 10,
  },
  feedbackOk: { backgroundColor: THEME.successBg, borderColor: THEME.success },
  feedbackBad: { backgroundColor: THEME.dangerBg, borderColor: THEME.danger },
  feedbackTitle: { fontSize: 16, fontWeight: '900' },
  feedbackSub: { color: THEME.textPrimary, fontSize: 12, fontWeight: '600' },
  waitsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 4 },
  waitChip: { alignItems: 'center', gap: 6 },
  waitKindText: { color: THEME.textSecondary, fontSize: 10, fontWeight: '700' },
  decompBox: {
    backgroundColor: THEME.bgDeep,
    borderRadius: 8,
    padding: 8,
    gap: 4,
  },
  decompTitle: { color: THEME.goldBright, fontSize: 11, fontWeight: '700' },
  decompText: { color: THEME.textPrimary, fontSize: 12, fontWeight: '600' },
  nextBtn: {
    backgroundColor: THEME.bgDeep,
    borderWidth: 1,
    borderColor: THEME.gold,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  nextBtnText: { color: THEME.goldBright, fontSize: 14, fontWeight: '800' },
  poolWrapper: { marginTop: 4 },
});
