import { MAHJONG_RULES } from './rules';
import {
  ALL_TILES,
  TERMINAL_AND_HONOR_INDICES,
  getTileSuit,
  indexToTile,
  sortTiles,
  tileToIndex,
  tilesToCounts,
} from './tiles';
import {
  DiscardSuggestion,
  ExtraTableInfo,
  FullCalculatorResult,
  Meld,
  RuleId,
  ShantenSuggestion,
  Suit,
  TileCode,
  WaitAnalysisResult,
  WaitInfo,
  WaitKind,
  WinningDecomposition,
} from './types';

function collectMelds(
  counts: number[],
  meldsRemaining: number,
  current: TileCode[][],
  results: TileCode[][][]
): void {
  if (meldsRemaining === 0) {
    results.push(current.map((m) => [...m]));
    return;
  }

  let first = -1;
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 0) {
      first = i;
      break;
    }
  }
  if (first === -1) return;

  // Option 1: Triplet
  if (counts[first] >= 3) {
    counts[first] -= 3;
    const t = indexToTile(first);
    current.push([t, t, t]);
    collectMelds(counts, meldsRemaining - 1, current, results);
    current.pop();
    counts[first] += 3;
  }

  // Option 2: Sequence
  if (first < 27 && first % 9 <= 6 && counts[first + 1] > 0 && counts[first + 2] > 0) {
    counts[first] -= 1;
    counts[first + 1] -= 1;
    counts[first + 2] -= 1;
    current.push([indexToTile(first), indexToTile(first + 1), indexToTile(first + 2)]);
    collectMelds(counts, meldsRemaining - 1, current, results);
    current.pop();
    counts[first] += 1;
    counts[first + 1] += 1;
    counts[first + 2] += 1;
  }
}

function dedupeDecompositions(decomps: WinningDecomposition[]): WinningDecomposition[] {
  const seen = new Set<string>();
  const unique: WinningDecomposition[] = [];
  for (const d of decomps) {
    const key =
      d.pattern +
      '|' +
      d.pair.join(',') +
      '|' +
      d.melds
        .map((m) => m.join(','))
        .sort()
        .join(';');
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(d);
    }
  }
  return unique;
}

function inferWaitKinds(waitTile: TileCode, decomps: WinningDecomposition[]): WaitKind[] {
  const kinds = new Set<WaitKind>();
  for (const d of decomps) {
    if (d.pattern === 'seven_pairs') {
      kinds.add('seven_pairs');
      continue;
    }
    if (d.pattern === 'thirteen_orphans') {
      kinds.add('thirteen_orphans');
      continue;
    }
    if (d.pair.includes(waitTile)) {
      kinds.add('tanki');
    }
    for (const meld of d.melds) {
      if (!meld.includes(waitTile)) continue;
      if (meld[0] === meld[1]) {
        kinds.add('shanpon');
      } else {
        const idx = meld.indexOf(waitTile);
        const firstNum = Number(meld[0][0]);
        if (idx === 1) {
          kinds.add('kanchan');
        } else if ((idx === 0 && firstNum === 7) || (idx === 2 && firstNum === 1)) {
          kinds.add('penchan');
        } else {
          kinds.add('ryanmen');
        }
      }
    }
  }
  return Array.from(kinds);
}

function findDecompositionsForWinningHand(
  counts: number[],
  rule: RuleId,
  closedMeldsNeeded: number,
  openMeldCount: number
): WinningDecomposition[] {
  const decomps: WinningDecomposition[] = [];
  const def = MAHJONG_RULES[rule];

  // 1. Standard (closedMeldsNeeded melds + 1 pair)
  for (let p = 0; p < 34; p++) {
    if (counts[p] >= 2) {
      counts[p] -= 2;
      const meldSolutions: TileCode[][][] = [];
      collectMelds(counts, closedMeldsNeeded, [], meldSolutions);
      const pairTile = indexToTile(p);
      for (const sol of meldSolutions) {
        decomps.push({
          pattern: 'standard',
          pair: [pairTile, pairTile],
          melds: sol,
        });
      }
      counts[p] += 2;
    }
  }

  // 2. Seven Pairs (no open melds, 14 tiles)
  if (openMeldCount === 0 && def.allowSevenPairs) {
    let validPairs = true;
    const pairs: TileCode[] = [];
    for (let i = 0; i < 34; i++) {
      if (counts[i] === 0) continue;
      if (counts[i] === 2) {
        const t = indexToTile(i);
        pairs.push(t, t);
      } else if (counts[i] === 4 && def.allowFourOfAKindInSevenPairs) {
        const t = indexToTile(i);
        pairs.push(t, t, t, t);
      } else {
        validPairs = false;
        break;
      }
    }
    if (validPairs && pairs.length === 14) {
      decomps.push({
        pattern: 'seven_pairs',
        pair: pairs,
        melds: [],
      });
    }
  }

  // 3. Thirteen Orphans (no open melds, 14 tiles)
  if (openMeldCount === 0 && def.allowThirteenOrphans) {
    let total = 0;
    let hasAllTerminals = true;
    let pairTile: TileCode | null = null;
    for (const idx of TERMINAL_AND_HONOR_INDICES) {
      if (counts[idx] === 0) {
        hasAllTerminals = false;
        break;
      }
      total += counts[idx];
      if (counts[idx] === 2) {
        pairTile = indexToTile(idx);
      }
    }
    if (hasAllTerminals && total === 14 && pairTile) {
      decomps.push({
        pattern: 'thirteen_orphans',
        pair: [pairTile, pairTile],
        melds: [TERMINAL_AND_HONOR_INDICES.map(indexToTile)],
      });
    }
  }

  return dedupeDecompositions(decomps);
}

function getSuitsPresent(tiles: TileCode[]): Set<Suit> {
  const suits = new Set<Suit>();
  for (const t of tiles) {
    suits.add(getTileSuit(t));
  }
  return suits;
}

export function analyzeWaits(
  closedHand: TileCode[],
  rule: RuleId,
  melds: Meld[] = [],
  extra?: ExtraTableInfo,
  visibleExtraTiles: TileCode[] = []
): WaitAnalysisResult {
  const def = MAHJONG_RULES[rule];
  const expectedHandCount = def.baseHandSize - melds.length * 3;

  if (closedHand.length !== expectedHandCount || expectedHandCount < 1) {
    return {
      rule,
      isTenpai: false,
      waits: [],
      totalRemaining: 0,
      expectedHandCount,
      actualHandCount: closedHand.length,
      errorReason: 'invalid_count',
    };
  }

  const allPlayerTiles = [...closedHand, ...melds.flatMap((m) => m.tiles)];

  if (!def.allowHonors && allPlayerTiles.some((t) => getTileSuit(t) === 'z')) {
    return {
      rule,
      isTenpai: false,
      waits: [],
      totalRemaining: 0,
      expectedHandCount,
      actualHandCount: closedHand.length,
      honorsViolated: true,
      errorReason: 'honors_not_allowed',
    };
  }

  const suitsInHand = getSuitsPresent(allPlayerTiles);
  if (def.requireMissingSuit) {
    if (suitsInHand.size > 2) {
      return {
        rule,
        isTenpai: false,
        waits: [],
        totalRemaining: 0,
        expectedHandCount,
        actualHandCount: closedHand.length,
        missingSuitViolated: true,
        errorReason: 'missing_suit',
      };
    }
    if (extra?.declaredMissingSuit && suitsInHand.has(extra.declaredMissingSuit)) {
      return {
        rule,
        isTenpai: false,
        waits: [],
        totalRemaining: 0,
        expectedHandCount,
        actualHandCount: closedHand.length,
        missingSuitViolated: true,
        errorReason: 'missing_suit',
      };
    }
  }

  const closedCounts = tilesToCounts(closedHand);
  const visibleCounts = tilesToCounts([...allPlayerTiles, ...visibleExtraTiles]);
  const closedMeldsNeeded = def.meldsNeeded - melds.length;
  const waits: WaitInfo[] = [];

  for (let i = 0; i < 34; i++) {
    const candidate = ALL_TILES[i];
    const suit = getTileSuit(candidate);

    if (!def.allowHonors && suit === 'z') continue;
    if (def.requireMissingSuit) {
      if (extra?.declaredMissingSuit === suit) continue;
      if (suitsInHand.size === 2 && !suitsInHand.has(suit)) continue;
    }

    // Cannot win on a 5th copy of a tile
    const usedByPlayer =
      closedCounts[i] +
      melds.reduce((acc, m) => acc + m.tiles.filter((t) => t === candidate).length, 0);
    if (usedByPlayer >= 4) continue;

    closedCounts[i] += 1;
    const decomps = findDecompositionsForWinningHand(
      closedCounts,
      rule,
      closedMeldsNeeded,
      melds.length
    );
    closedCounts[i] -= 1;

    if (decomps.length > 0) {
      const remaining = Math.max(0, 4 - visibleCounts[i]);
      waits.push({
        tile: candidate,
        remaining,
        decompositions: decomps,
        waitKinds: inferWaitKinds(candidate, decomps),
      });
    }
  }

  const totalRemaining = waits.reduce((sum, w) => sum + w.remaining, 0);

  return {
    rule,
    isTenpai: waits.length > 0,
    waits,
    totalRemaining,
    expectedHandCount,
    actualHandCount: closedHand.length,
  };
}

// Fast standard shanten calculation (supports 13-tile and 16-tile hands)
function calculateStandardShanten(counts: number[], meldsNeeded: number): number {
  let bestShanten = meldsNeeded * 2;

  function search(idx: number, melds: number, taatsu: number, hasPair: boolean): void {
    // Bound taatsu so melds + taatsu <= meldsNeeded
    const effectiveTaatsu = Math.min(taatsu, meldsNeeded - melds);
    const shanten = meldsNeeded * 2 - melds * 2 - effectiveTaatsu - (hasPair ? 1 : 0);
    if (shanten < bestShanten) {
      bestShanten = shanten;
    }
    if (bestShanten <= -1) return;

    while (idx < 34 && counts[idx] === 0) {
      idx += 1;
    }
    if (idx >= 34) return;

    // Triplet
    if (counts[idx] >= 3) {
      counts[idx] -= 3;
      search(idx, melds + 1, taatsu, hasPair);
      counts[idx] += 3;
    }

    // Sequence
    if (idx < 27 && idx % 9 <= 6 && counts[idx + 1] > 0 && counts[idx + 2] > 0) {
      counts[idx] -= 1;
      counts[idx + 1] -= 1;
      counts[idx + 2] -= 1;
      search(idx, melds + 1, taatsu, hasPair);
      counts[idx] += 1;
      counts[idx + 1] += 1;
      counts[idx + 2] += 1;
    }

    // Pair
    if (counts[idx] >= 2) {
      counts[idx] -= 2;
      if (!hasPair) {
        search(idx, melds, taatsu, true);
      }
      if (melds + taatsu < meldsNeeded) {
        search(idx, melds, taatsu + 1, hasPair);
      }
      counts[idx] += 2;
    }

    // Proto-sequences (taatsu)
    if (idx < 27 && melds + taatsu < meldsNeeded) {
      if (idx % 9 <= 7 && counts[idx + 1] > 0) {
        counts[idx] -= 1;
        counts[idx + 1] -= 1;
        search(idx, melds, taatsu + 1, hasPair);
        counts[idx] += 1;
        counts[idx + 1] += 1;
      }
      if (idx % 9 <= 6 && counts[idx + 2] > 0) {
        counts[idx] -= 1;
        counts[idx + 2] -= 1;
        search(idx, melds, taatsu + 1, hasPair);
        counts[idx] += 1;
        counts[idx + 2] += 1;
      }
    }

    // Skip one tile
    counts[idx] -= 1;
    search(idx, melds, taatsu, hasPair);
    counts[idx] += 1;
  }

  search(0, 0, 0, false);
  return bestShanten;
}

function calculateSevenPairsShanten(counts: number[], allowFour: boolean): number {
  let pairs = 0;
  let kinds = 0;
  for (let i = 0; i < 34; i++) {
    if (counts[i] === 0) continue;
    kinds += 1;
    if (allowFour) {
      pairs += Math.floor(counts[i] / 2);
    } else if (counts[i] >= 2) {
      pairs += 1;
    }
  }
  const missingKinds = allowFour ? 0 : Math.max(0, 7 - kinds);
  return 6 - pairs + missingKinds;
}

function calculateKokushiShanten(counts: number[]): number {
  let distinct = 0;
  let hasPair = false;
  for (const idx of TERMINAL_AND_HONOR_INDICES) {
    if (counts[idx] > 0) {
      distinct += 1;
      if (counts[idx] >= 2) hasPair = true;
    }
  }
  return 13 - distinct - (hasPair ? 1 : 0);
}

export function calculateShanten(
  closedHand: TileCode[],
  rule: RuleId,
  openMeldCount: number
): number {
  const def = MAHJONG_RULES[rule];
  const counts = tilesToCounts(closedHand);
  const closedMeldsNeeded = def.meldsNeeded - openMeldCount;
  let best = calculateStandardShanten(counts, closedMeldsNeeded);

  if (openMeldCount === 0 && def.allowSevenPairs) {
    best = Math.min(best, calculateSevenPairsShanten(counts, def.allowFourOfAKindInSevenPairs));
  }
  if (openMeldCount === 0 && def.allowThirteenOrphans) {
    best = Math.min(best, calculateKokushiShanten(counts));
  }
  return best;
}

export function calculateDiscardAdvice(
  closedHand: TileCode[],
  rule: RuleId,
  melds: Meld[] = [],
  extra?: ExtraTableInfo,
  visibleExtraTiles: TileCode[] = []
): FullCalculatorResult {
  const def = MAHJONG_RULES[rule];
  const expectedTenpaiCount = def.baseHandSize - melds.length * 3;
  const expectedDiscardCount = expectedTenpaiCount + 1;
  const notes: string[] = [];

  if (extra && extra.flowers > 0 && def.allowFlowers) {
    notes.push(`已记录 ${extra.flowers} 张花牌（计入台/番，不占手牌张数）。`);
  }
  if (melds.length > 0) {
    notes.push(`当前已有 ${melds.length} 组副露，手牌标准听牌张数为 ${expectedTenpaiCount} 张。`);
  }

  // Case 1: Ready for direct Tenpai wait check (13/16 minus 3*melds)
  if (closedHand.length === expectedTenpaiCount) {
    const tenpaiResult = analyzeWaits(closedHand, rule, melds, extra, visibleExtraTiles);
    return {
      mode: 'tenpai',
      tenpaiResult,
      notes,
    };
  }

  // Case 2: One extra tile (14/17 minus 3*melds) -> Suggest best discards
  if (closedHand.length === expectedDiscardCount) {
    const allPlayerTiles = [...closedHand, ...melds.flatMap((m) => m.tiles)];
    if (!def.allowHonors && allPlayerTiles.some((t) => getTileSuit(t) === 'z')) {
      return {
        mode: 'invalid',
        notes: ['当前规则（四川麻将）不包含字牌，请先移除字牌。'],
      };
    }

    const uniqueHandTiles = sortTiles(Array.from(new Set(closedHand)));
    const discardSuggestions: DiscardSuggestion[] = [];

    for (const discard of uniqueHandTiles) {
      const idx = closedHand.indexOf(discard);
      const remainingHand = [...closedHand.slice(0, idx), ...closedHand.slice(idx + 1)];
      const res = analyzeWaits(remainingHand, rule, melds, extra, [...visibleExtraTiles, discard]);
      if (res.isTenpai) {
        discardSuggestions.push({
          discard,
          waits: res.waits,
          totalRemaining: res.totalRemaining,
          waitCount: res.waits.length,
        });
      }
    }

    discardSuggestions.sort((a, b) => {
      if (b.totalRemaining !== a.totalRemaining) return b.totalRemaining - a.totalRemaining;
      return b.waitCount - a.waitCount;
    });

    if (discardSuggestions.length > 0) {
      return {
        mode: 'discard',
        discardSuggestions,
        notes,
      };
    }

    // Not 0-shanten yet -> compute Shanten & Ukeire
    const currentShanten = calculateShanten(closedHand, rule, melds.length);
    const visibleCounts = tilesToCounts([...allPlayerTiles, ...visibleExtraTiles]);
    const shantenSuggestions: ShantenSuggestion[] = [];

    for (const discard of uniqueHandTiles) {
      const idx = closedHand.indexOf(discard);
      const remainingHand = [...closedHand.slice(0, idx), ...closedHand.slice(idx + 1)];
      const afterDiscardShanten = calculateShanten(remainingHand, rule, melds.length);
      if (afterDiscardShanten > currentShanten) continue;

      const ukeireTiles: { tile: TileCode; remaining: number }[] = [];
      for (let i = 0; i < 34; i++) {
        const cand = ALL_TILES[i];
        if (!def.allowHonors && getTileSuit(cand) === 'z') continue;
        if (def.requireMissingSuit && extra?.declaredMissingSuit === getTileSuit(cand)) continue;
        if (visibleCounts[i] >= 4) continue;

        const withDraw = [...remainingHand, cand];
        const nextShanten = calculateShanten(withDraw, rule, melds.length);
        if (nextShanten < afterDiscardShanten) {
          ukeireTiles.push({
            tile: cand,
            remaining: Math.max(0, 4 - visibleCounts[i]),
          });
        }
      }

      const totalUkeire = ukeireTiles.reduce((s, u) => s + u.remaining, 0);
      if (totalUkeire > 0) {
        shantenSuggestions.push({
          discard,
          shanten: afterDiscardShanten,
          ukeireTiles,
          totalUkeire,
        });
      }
    }

    shantenSuggestions.sort((a, b) => {
      if (a.shanten !== b.shanten) return a.shanten - b.shanten;
      return b.totalUkeire - a.totalUkeire;
    });

    return {
      mode: 'shanten',
      currentShanten,
      shantenSuggestions,
      notes,
    };
  }

  return {
    mode: 'invalid',
    notes: [
      `当前手牌为 ${closedHand.length} 张；配合 ${melds.length} 组副露，需要 ${expectedTenpaiCount} 张（听牌查询）或 ${expectedDiscardCount} 张（何切建议）。`,
    ],
  };
}
