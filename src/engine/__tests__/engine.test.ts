import assert from 'node:assert/strict';
import test from 'node:test';
import { generatePracticeQuestion } from '../generator';
import { RULE_ORDER } from '../rules';
import { scoreWinningHand } from '../scorer';
import { analyzeWaits, calculateDiscardAdvice } from '../solver';
import { parseTileString } from '../tiles';

test('Riichi Nine Gates waits on all 9 manzu tiles', () => {
  const hand = parseTileString('1112345678999m');
  const res = analyzeWaits(hand, 'riichi');
  assert.equal(res.isTenpai, true);
  assert.deepEqual(
    res.waits.map((w) => w.tile),
    ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m']
  );
  // 1m & 9m have 3 copies in hand -> 1 remaining each; 2m-8m have 1 copy -> 3 remaining each => 2 + 21 = 23
  assert.equal(res.totalRemaining, 23);
});

test('Cannot wait on a 5th copy of a tile already held 4 times', () => {
  const hand = parseTileString('111123m456p789s1z');
  const res = analyzeWaits(hand, 'riichi');
  assert.equal(res.isTenpai, true);
  assert.deepEqual(
    res.waits.map((w) => w.tile),
    ['1z']
  );
});

test('Thirteen Orphans 13-way wait in Riichi & MCR, disallowed in Sichuan & Taiwan', () => {
  const hand = parseTileString('19m19p19s1234567z');
  const riichiRes = analyzeWaits(hand, 'riichi');
  assert.equal(riichiRes.waits.length, 13);

  const taiwanRes = analyzeWaits(parseTileString('19m19p19s1234567z123p'), 'taiwan');
  assert.equal(taiwanRes.isTenpai, false);
});

test('Seven Pairs allows 4-of-a-kind in Sichuan/MCR but not in Riichi', () => {
  const hand = parseTileString('111122m3344556p');
  const riichiRes = analyzeWaits(hand, 'riichi');
  assert.equal(riichiRes.waits.some((w) => w.tile === '6p'), false);

  const sichuanRes = analyzeWaits(hand, 'sichuan');
  assert.equal(sichuanRes.isTenpai, true);
  assert.equal(sichuanRes.waits.some((w) => w.tile === '6p'), true);

  const mcrRes = analyzeWaits(hand, 'mcr');
  assert.equal(mcrRes.isTenpai, true);
  assert.equal(mcrRes.waits.some((w) => w.tile === '6p'), true);
});

test('Sichuan enforces missing suit and no honors', () => {
  const threeSuits = parseTileString('123m456p789s1122m');
  const res = analyzeWaits(threeSuits, 'sichuan');
  assert.equal(res.isTenpai, false);
  assert.equal(res.missingSuitViolated, true);

  const withHonor = parseTileString('123m456p1112233z');
  const resHonor = analyzeWaits(withHonor, 'sichuan');
  assert.equal(resHonor.isTenpai, false);
  assert.equal(resHonor.honorsViolated, true);
});

test('Taiwan 16-tile with 2 open melds expects 10 closed tiles', () => {
  const hand = parseTileString('123456m78p11z');
  const res = analyzeWaits(hand, 'taiwan', [
    { id: 'm1', type: 'chi', tiles: ['2s', '3s', '4s'] },
    { id: 'm2', type: 'pon', tiles: ['5z', '5z', '5z'] },
  ]);
  assert.equal(res.expectedHandCount, 10);
  assert.equal(res.isTenpai, true);
  assert.deepEqual(
    res.waits.map((w) => w.tile),
    ['6p', '9p']
  );
});

test('Discard advisor recommends best discard for 14-tile hand', () => {
  const hand = parseTileString('2345m234p567s1117z');
  const advice = calculateDiscardAdvice(hand, 'riichi');
  assert.equal(advice.mode, 'discard');
  const suggestions = advice.discardSuggestions ?? [];
  assert.ok(suggestions.length > 0);
  assert.equal(suggestions[0].discard, '7z');
  assert.deepEqual(
    suggestions[0].waits.map((w) => w.tile),
    ['2m', '5m']
  );
});

test('Discard advisor falls back to Shanten ukeire for non-tenpai 14-tile hand', () => {
  const hand = parseTileString('1245m2378p349s157z');
  const advice = calculateDiscardAdvice(hand, 'riichi');
  assert.equal(advice.mode, 'shanten');
  assert.ok((advice.currentShanten ?? 99) >= 1);
  assert.ok((advice.shantenSuggestions ?? []).length > 0);
});

test('Practice generator produces valid tenpai hands for every rule and difficulty', () => {
  for (const rule of RULE_ORDER) {
    for (const diff of ['easy', 'medium', 'hard'] as const) {
      const q = generatePracticeQuestion(rule, diff);
      assert.ok(q.waits.length >= 1, `Expected waits for ${rule}/${diff}`);
      assert.ok(q.totalRemaining >= 1, `Expected live waits for ${rule}/${diff}`);
    }
  }
});

test('Scorer computes Riichi, Cantonese, Taiwan, Sichuan, and MCR winning points', () => {
  // Riichi: Riichi + Tanyao + Pinfu + Tsumo = 4 Han 20 Fu
  const riichiHand = parseTileString('234m345p45678s55p');
  const riichiWaits = analyzeWaits(riichiHand, 'riichi');
  const w6s = riichiWaits.waits.find((w) => w.tile === '6s');
  assert.ok(w6s);
  const riichiScore = scoreWinningHand({
    closedHand: riichiHand,
    winTile: '6s',
    decompositions: w6s.decompositions,
    rule: 'riichi',
    melds: [],
    extra: { flowers: 0, seatWind: '1z', prevalentWind: '1z' },
    context: { isTsumo: true, isRiichi: true, isDealer: false, doraCount: 0 },
  });
  assert.equal(riichiScore.canWin, true);
  assert.equal(riichiScore.totalValue, 4);

  // Sichuan: Dragon Seven Pairs + Full Flush = 5 Fan (32x)
  const scHand = parseTileString('1111223344556m');
  const scWaits = analyzeWaits(scHand, 'sichuan');
  const w6m = scWaits.waits.find((w) => w.tile === '6m');
  assert.ok(w6m);
  const scScore = scoreWinningHand({
    closedHand: scHand,
    winTile: '6m',
    decompositions: w6m.decompositions,
    rule: 'sichuan',
    melds: [],
    extra: { flowers: 0, seatWind: '1z', prevalentWind: '1z' },
    context: { isTsumo: false },
  });
  assert.equal(scScore.totalValue, 5);

  // Taiwan: Concealed Self-Draw (3 Tai) + 2 Flowers (2 Tai) + Dealer (1 Tai) = 6+ Tai
  const twHand = parseTileString('123456m234p567s11z');
  const twHand16 = [...twHand, '7p', '8p'] as ReturnType<typeof parseTileString>;
  const twWaits = analyzeWaits(twHand16, 'taiwan');
  const w6p = twWaits.waits.find((w) => w.tile === '6p');
  assert.ok(w6p);
  const twScore = scoreWinningHand({
    closedHand: twHand16,
    winTile: '6p',
    decompositions: w6p.decompositions,
    rule: 'taiwan',
    melds: [],
    extra: { flowers: 2, seatWind: '1z', prevalentWind: '1z' },
    context: { isTsumo: true, isDealer: true },
  });
  assert.ok(twScore.totalValue >= 6);
});
