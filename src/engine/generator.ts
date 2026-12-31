import { MAHJONG_RULES } from './rules';
import { analyzeWaits } from './solver';
import { indexToTile, sortTiles, tilesToCounts } from './tiles';
import { Difficulty, PracticeQuestion, RuleId, Suit, TileCode } from './types';

function randInt(max: number): number {
  return Math.floor(Math.random() * max);
}

function pickRandom<T>(arr: T[]): T {
  return arr[randInt(arr.length)];
}

function canAddTiles(counts: number[], tiles: TileCode[]): boolean {
  const temp: Record<string, number> = {};
  for (const t of tiles) {
    temp[t] = (temp[t] || 0) + 1;
  }
  for (const [tile, qty] of Object.entries(temp)) {
    const code = tile as TileCode;
    const suit = code[1] as Suit;
    const num = Number(code[0]);
    const idx =
      suit === 'm'
        ? num - 1
        : suit === 'p'
          ? 9 + num - 1
          : suit === 's'
            ? 18 + num - 1
            : 27 + num - 1;
    if (counts[idx] + qty > 4) return false;
  }
  return true;
}

function addTiles(counts: number[], tiles: TileCode[]): void {
  for (const code of tiles) {
    const suit = code[1] as Suit;
    const num = Number(code[0]);
    const idx =
      suit === 'm'
        ? num - 1
        : suit === 'p'
          ? 9 + num - 1
          : suit === 's'
            ? 18 + num - 1
            : 27 + num - 1;
    counts[idx] += 1;
  }
}

function buildRandomMeld(allowedSuits: Suit[], preferSeq: boolean): TileCode[] {
  const suit = pickRandom(allowedSuits);
  if (suit === 'z') {
    const num = 1 + randInt(7);
    const t = `${num}z` as TileCode;
    return [t, t, t];
  }
  if (preferSeq || Math.random() < 0.78) {
    const start = 1 + randInt(7);
    return [`${start}${suit}` as TileCode, `${start + 1}${suit}` as TileCode, `${start + 2}${suit}` as TileCode];
  }
  const num = 1 + randInt(9);
  const t = `${num}${suit}` as TileCode;
  return [t, t, t];
}

function buildRandomPair(allowedSuits: Suit[]): TileCode[] {
  const suit = pickRandom(allowedSuits);
  const maxNum = suit === 'z' ? 7 : 9;
  const num = 1 + randInt(maxNum);
  const t = `${num}${suit}` as TileCode;
  return [t, t];
}

function buildWinningHand(rule: RuleId, allowedSuits: Suit[], preferSeq: boolean): TileCode[] | null {
  const def = MAHJONG_RULES[rule];
  const counts = new Array<number>(34).fill(0);

  for (let m = 0; m < def.meldsNeeded; m++) {
    let added = false;
    for (let attempt = 0; attempt < 25; attempt++) {
      const meld = buildRandomMeld(allowedSuits, preferSeq);
      if (canAddTiles(counts, meld)) {
        addTiles(counts, meld);
        added = true;
        break;
      }
    }
    if (!added) return null;
  }

  let pairAdded = false;
  for (let attempt = 0; attempt < 25; attempt++) {
    const pair = buildRandomPair(allowedSuits);
    if (canAddTiles(counts, pair)) {
      addTiles(counts, pair);
      pairAdded = true;
      break;
    }
  }
  if (!pairAdded) return null;

  const out: TileCode[] = [];
  for (let i = 0; i < 34; i++) {
    for (let c = 0; c < counts[i]; c++) {
      out.push(indexToTile(i));
    }
  }
  return out;
}

function getCandidateSuits(rule: RuleId, difficulty: Difficulty): Suit[] {
  const def = MAHJONG_RULES[rule];
  const numberSuits: Suit[] = ['m', 'p', 's'];

  if (difficulty === 'hard') {
    // Chinitsu (single suit) for multi-wait challenges!
    return [pickRandom(numberSuits)];
  }
  if (difficulty === 'medium') {
    const mainSuit = pickRandom(numberSuits);
    if (def.allowHonors) {
      return [mainSuit, 'z'];
    }
    // Sichuan medium: 2 number suits (missing 1 suit)
    const other = pickRandom(numberSuits.filter((s) => s !== mainSuit));
    return [mainSuit, other];
  }

  // Easy
  if (def.requireMissingSuit) {
    const excluded = pickRandom(numberSuits);
    return numberSuits.filter((s) => s !== excluded);
  }
  return def.allowHonors ? ['m', 'p', 's', 'z'] : ['m', 'p', 's'];
}

export function generatePracticeQuestion(rule: RuleId, difficulty: Difficulty): PracticeQuestion {
  const minWaits = difficulty === 'hard' ? 3 : difficulty === 'medium' ? 2 : 1;
  let bestCandidate: PracticeQuestion | null = null;

  for (let attempt = 0; attempt < 40; attempt++) {
    const suits = getCandidateSuits(rule, difficulty);
    const winning = buildWinningHand(rule, suits, difficulty !== 'easy');
    if (!winning) continue;

    // Pick a random tile to remove to form Tenpai
    const removeIdx = randInt(winning.length);
    const tenpai = sortTiles([...winning.slice(0, removeIdx), ...winning.slice(removeIdx + 1)]);
    const analysis = analyzeWaits(tenpai, rule);
    if (!analysis.isTenpai) continue;

    // Ensure at least 1 wait has remaining > 0
    if (analysis.totalRemaining === 0) continue;

    const candidate: PracticeQuestion = {
      id: `${rule}-${difficulty}-${Date.now()}-${attempt}`,
      rule,
      difficulty,
      hand: tenpai,
      waits: analysis.waits,
      totalRemaining: analysis.totalRemaining,
    };

    if (!bestCandidate || candidate.waits.length > bestCandidate.waits.length) {
      bestCandidate = candidate;
    }

    if (candidate.waits.length >= minWaits) {
      return candidate;
    }
  }

  if (bestCandidate) return bestCandidate;

  // Deterministic safe fallback per rule
  const fallbackHands: Record<RuleId, TileCode[]> = {
    riichi: ['2m', '3m', '4m', '5m', '6m', '7m', '8m', '3p', '4p', '5p', '6s', '6s', '6s'],
    mcr: ['1m', '2m', '3m', '4p', '5p', '6p', '2s', '3s', '4s', '5s', '6s', '7s', '5z'],
    cantonese: ['2m', '3m', '4m', '5m', '6m', '7m', '3p', '4p', '5p', '6z', '6z', '7z', '7z'],
    sichuan: ['1m', '1m', '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '9m', '9m'],
    taiwan: ['1m', '2m', '3m', '4m', '5m', '6m', '2p', '3p', '4p', '5s', '6s', '7s', '1z', '1z', '7s', '8s'],
  };
  const fb = sortTiles(fallbackHands[rule]);
  const res = analyzeWaits(fb, rule);
  return {
    id: `${rule}-fallback-${Date.now()}`,
    rule,
    difficulty,
    hand: fb,
    waits: res.waits,
    totalRemaining: res.totalRemaining,
  };
}

export function verifyHandCountsValid(tiles: TileCode[]): boolean {
  const counts = tilesToCounts(tiles);
  return counts.every((c) => c <= 4);
}
