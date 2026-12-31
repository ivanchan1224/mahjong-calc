import { getTileNumber, getTileSuit, tilesToCounts } from './tiles';
import { ExtraTableInfo, Meld, RuleId, Suit, TileCode, WinningDecomposition } from './types';

export interface WinContext {
  isTsumo: boolean;
  isRiichi?: boolean;
  isDealer?: boolean;
  doraCount?: number;
}

export interface LocalizedText {
  zh: string;
  'zh-TW': string;
  en: string;
}

export interface YakuItem {
  name: LocalizedText;
  value: number;
  unit: 'fan' | 'tai' | 'yakuman';
}

export interface WinScoreResult {
  rule: RuleId;
  canWin: boolean;
  items: YakuItem[];
  totalValue: number;
  fu?: number;
  pointsLabel: LocalizedText;
  warning?: LocalizedText;
}

function isTerminalOrHonor(tile: TileCode): boolean {
  const suit = getTileSuit(tile);
  if (suit === 'z') return true;
  const num = getTileNumber(tile);
  return num === 1 || num === 9;
}

function isTerminal(tile: TileCode): boolean {
  const suit = getTileSuit(tile);
  if (suit === 'z') return false;
  const num = getTileNumber(tile);
  return num === 1 || num === 9;
}

function isDragon(tile: TileCode): boolean {
  return tile === '5z' || tile === '6z' || tile === '7z';
}

function meldToGroup(m: Meld): TileCode[] {
  return m.tiles;
}

function isTripletGroup(group: TileCode[]): boolean {
  return group.length >= 3 && group[0] === group[1];
}

function isSequenceGroup(group: TileCode[]): boolean {
  return group.length === 3 && group[0] !== group[1];
}

function ceil100(n: number): number {
  return Math.ceil(n / 100) * 100;
}

function checkWaitTypeForDecomp(
  winTile: TileCode,
  decomp: WinningDecomposition
): 'ryanmen' | 'kanchan' | 'penchan' | 'shanpon' | 'tanki' | 'special' {
  if (decomp.pattern !== 'standard') return 'special';
  if (decomp.pair[0] === winTile) return 'tanki';
  for (const m of decomp.melds) {
    if (!m.includes(winTile)) continue;
    if (m[0] === m[1]) return 'shanpon';
    const idx = m.indexOf(winTile);
    const start = getTileNumber(m[0]);
    if (idx === 1) return 'kanchan';
    if ((idx === 0 && start === 7) || (idx === 2 && start === 1)) return 'penchan';
    return 'ryanmen';
  }
  return 'ryanmen';
}

function getSuitStats(allTiles: TileCode[]) {
  const suits = new Set<Suit>();
  let hasHonors = false;
  for (const t of allTiles) {
    const s = getTileSuit(t);
    if (s === 'z') hasHonors = true;
    else suits.add(s);
  }
  return { numberSuitsCount: suits.size, hasHonors, onlyHonors: suits.size === 0 && hasHonors };
}

function checkIttsu(sequences: TileCode[][]): boolean {
  for (const suit of ['m', 'p', 's'] as const) {
    const has123 = sequences.some((s) => s[0] === (`1${suit}` as TileCode));
    const has456 = sequences.some((s) => s[0] === (`4${suit}` as TileCode));
    const has789 = sequences.some((s) => s[0] === (`7${suit}` as TileCode));
    if (has123 && has456 && has789) return true;
  }
  return false;
}

function checkSanshoku(sequences: TileCode[][]): boolean {
  for (let start = 1; start <= 7; start++) {
    const hasM = sequences.some((s) => s[0] === (`${start}m` as TileCode));
    const hasP = sequences.some((s) => s[0] === (`${start}p` as TileCode));
    const hasS = sequences.some((s) => s[0] === (`${start}s` as TileCode));
    if (hasM && hasP && hasS) return true;
  }
  return false;
}

function item(zh: string, zhTw: string, en: string, value: number, unit: YakuItem['unit']): YakuItem {
  return { name: { zh, 'zh-TW': zhTw, en }, value, unit };
}

function scoreRiichi(
  closedHand: TileCode[],
  winTile: TileCode,
  decomp: WinningDecomposition,
  melds: Meld[],
  extra: ExtraTableInfo,
  ctx: WinContext
): WinScoreResult {
  const items: YakuItem[] = [];
  const isConcealed = melds.every((m) => m.type === 'closed_kong');
  const fullClosed = [...closedHand, winTile];
  const allTiles = [...fullClosed, ...melds.flatMap(meldToGroup)];
  const openGroups = melds.map(meldToGroup);
  const allGroups = [...decomp.melds, ...openGroups];
  const sequences = allGroups.filter(isSequenceGroup);
  const triplets = allGroups.filter(isTripletGroup);
  const { numberSuitsCount, hasHonors, onlyHonors } = getSuitStats(allTiles);
  const waitKind = checkWaitTypeForDecomp(winTile, decomp);

  // Yakuman checks
  let yakumanCount = 0;
  if (decomp.pattern === 'thirteen_orphans') {
    yakumanCount += 1;
    items.push(item('国士无双', '國士無雙', 'Thirteen Orphans', 13, 'yakuman'));
  } else if (decomp.pattern === 'standard') {
    const closedTripletsCount =
      decomp.melds.filter(
        (m) => isTripletGroup(m) && (ctx.isTsumo || waitKind !== 'shanpon' || m[0] !== winTile)
      ).length + melds.filter((m) => m.type === 'closed_kong').length;

    if (isConcealed && closedTripletsCount === 4) {
      yakumanCount += 1;
      items.push(item('四暗刻', '四暗刻', 'Four Concealed Triplets', 13, 'yakuman'));
    }
    const dragonTriplets = triplets.filter((g) => isDragon(g[0])).length;
    if (dragonTriplets === 3) {
      yakumanCount += 1;
      items.push(item('大三元', '大三元', 'Big Three Dragons', 13, 'yakuman'));
    }
    if (onlyHonors) {
      yakumanCount += 1;
      items.push(item('字一色', '字一色', 'All Honors', 13, 'yakuman'));
    }
    if (allTiles.every(isTerminal)) {
      yakumanCount += 1;
      items.push(item('清老头', '清老頭', 'All Terminals', 13, 'yakuman'));
    }
  }

  if (yakumanCount > 0) {
    const base = 8000 * yakumanCount;
    const pts = ctx.isTsumo
      ? ctx.isDealer
        ? {
            zh: `庄家自摸 每家 ${ceil100(base * 2)} 点（共 ${ceil100(base * 6)}）`,
            'zh-TW': `莊家自摸 每家 ${ceil100(base * 2)} 點（共 ${ceil100(base * 6)}）`,
            en: `Dealer Tsumo ${ceil100(base * 2)} all (${ceil100(base * 6)})`,
          }
        : {
            zh: `闲家自摸 ${ceil100(base)} / ${ceil100(base * 2)} 点（共 ${ceil100(base * 4)}）`,
            'zh-TW': `閒家自摸 ${ceil100(base)} / ${ceil100(base * 2)} 點（共 ${ceil100(base * 4)}）`,
            en: `Tsumo ${ceil100(base)}/${ceil100(base * 2)} (${ceil100(base * 4)})`,
          }
      : {
          zh: `荣和 ${ceil100(base * (ctx.isDealer ? 6 : 4))} 点`,
          'zh-TW': `榮和 ${ceil100(base * (ctx.isDealer ? 6 : 4))} 點`,
          en: `Ron ${ceil100(base * (ctx.isDealer ? 6 : 4))} pts`,
        };
    return {
      rule: 'riichi',
      canWin: true,
      items,
      totalValue: 13 * yakumanCount,
      pointsLabel: pts,
    };
  }

  // Standard Yaku
  if (isConcealed && ctx.isRiichi) {
    items.push(item('立直', '立直', 'Riichi', 1, 'fan'));
  }
  if (isConcealed && ctx.isTsumo) {
    items.push(item('门前清自摸和', '門前清自摸和', 'Fully Concealed Hand', 1, 'fan'));
  }
  if (allTiles.every((t) => !isTerminalOrHonor(t))) {
    items.push(item('断幺九', '斷么九', 'All Simples (Tanyao)', 1, 'fan'));
  }

  if (decomp.pattern === 'seven_pairs') {
    items.push(item('七对子', '七對子', 'Seven Pairs', 2, 'fan'));
  } else if (decomp.pattern === 'standard') {
    const pairTile = decomp.pair[0];
    const pairIsYakuhai =
      isDragon(pairTile) || pairTile === extra.seatWind || pairTile === extra.prevalentWind;

    // Pinfu
    if (isConcealed && sequences.length === 4 && !pairIsYakuhai && waitKind === 'ryanmen') {
      items.push(item('平和', '平和', 'Pinfu', 1, 'fan'));
    }

    // Iipeikou / Ryanpeikou
    if (isConcealed && sequences.length >= 2) {
      const seqKeys = sequences.map((s) => s.join(''));
      const freq: Record<string, number> = {};
      seqKeys.forEach((k) => {
        freq[k] = (freq[k] || 0) + 1;
      });
      const pairCount = Object.values(freq).reduce((sum, c) => sum + Math.floor(c / 2), 0);
      if (pairCount === 2) {
        items.push(item('二盃口', '二盃口', 'Twice Pure Double Sequence', 3, 'fan'));
      } else if (pairCount === 1) {
        items.push(item('一盃口', '一盃口', 'Pure Double Sequence', 1, 'fan'));
      }
    }

    // Yakuhai triplets
    for (const g of triplets) {
      const t = g[0];
      if (t === '5z') items.push(item('役牌·白', '役牌·白', 'White Dragon', 1, 'fan'));
      if (t === '6z') items.push(item('役牌·发', '役牌·發', 'Green Dragon', 1, 'fan'));
      if (t === '7z') items.push(item('役牌·中', '役牌·中', 'Red Dragon', 1, 'fan'));
      if (t === extra.seatWind) items.push(item('自风牌', '自風牌', 'Seat Wind', 1, 'fan'));
      if (t === extra.prevalentWind) items.push(item('场风牌', '場風牌', 'Prevalent Wind', 1, 'fan'));
    }

    // Ittsu & Sanshoku
    if (checkIttsu(sequences)) {
      items.push(item('一气通贯', '一氣通貫', 'Pure Straight', isConcealed ? 2 : 1, 'fan'));
    }
    if (checkSanshoku(sequences)) {
      items.push(item('三色同顺', '三色同順', 'Mixed Triple Sequence', isConcealed ? 2 : 1, 'fan'));
    }

    // Toitoi & Sanankou
    if (triplets.length === 4) {
      items.push(item('对对和', '對對和', 'All Triplets', 2, 'fan'));
    }
    const closedTriplets =
      decomp.melds.filter(
        (m) => isTripletGroup(m) && (ctx.isTsumo || waitKind !== 'shanpon' || m[0] !== winTile)
      ).length + melds.filter((m) => m.type === 'closed_kong').length;
    if (closedTriplets === 3) {
      items.push(item('三暗刻', '三暗刻', 'Three Concealed Triplets', 2, 'fan'));
    }

    // Shousangen
    const dragonTriplets = triplets.filter((g) => isDragon(g[0])).length;
    if (dragonTriplets === 2 && isDragon(pairTile)) {
      items.push(item('小三元', '小三元', 'Little Three Dragons', 2, 'fan'));
    }

    // Honroutou / Chanta / Junchan
    if (allTiles.every(isTerminalOrHonor) && hasHonors) {
      items.push(item('混老头', '混老頭', 'All Terminals & Honors', 2, 'fan'));
    } else if (
      allGroups.every((g) => g.some(isTerminalOrHonor)) &&
      isTerminalOrHonor(pairTile) &&
      sequences.length > 0
    ) {
      if (hasHonors) {
        items.push(
          item('混全带幺九', '混全帶么九', 'Half Outside Hand', isConcealed ? 2 : 1, 'fan')
        );
      } else {
        items.push(
          item('纯全带幺九', '純全帶么九', 'Fully Outside Hand', isConcealed ? 3 : 2, 'fan')
        );
      }
    }
  }

  // Flush
  if (numberSuitsCount === 1 && hasHonors) {
    items.push(item('混一色', '混一色', 'Half Flush', isConcealed ? 3 : 2, 'fan'));
  } else if (numberSuitsCount === 1 && !hasHonors) {
    items.push(item('清一色', '清一色', 'Full Flush', isConcealed ? 6 : 5, 'fan'));
  }

  const realYakuFan = items.reduce((s, y) => s + y.value, 0);
  if (realYakuFan === 0) {
    return {
      rule: 'riichi',
      canWin: false,
      items: [],
      totalValue: 0,
      pointsLabel: { zh: '0 番（无役）', 'zh-TW': '0 番（無役）', en: '0 Han (No Yaku)' },
      warning: {
        zh: '当前手牌无役（可勾选「立直」或「自摸」，或凑役牌/断幺九）。',
        'zh-TW': '目前手牌無役（可勾選「立直」或「自摸」，或湊役牌/斷么九）。',
        en: 'No Yaku yet (enable Riichi/Tsumo or add a Yaku).',
      },
    };
  }

  if ((ctx.doraCount ?? 0) > 0) {
    items.push(item('宝牌', '寶牌', 'Dora', ctx.doraCount!, 'fan'));
  }

  const totalFan = items.reduce((s, y) => s + y.value, 0);

  // Fu calculation
  let fu = 20;
  const hasPinfu = items.some((i) => i.name.en === 'Pinfu');
  if (decomp.pattern === 'seven_pairs') {
    fu = 25;
  } else {
    if (isConcealed && !ctx.isTsumo) fu += 10;
    if (ctx.isTsumo && !hasPinfu) fu += 2;
    if (waitKind === 'kanchan' || waitKind === 'penchan' || waitKind === 'tanki') fu += 2;
    const pairTile = decomp.pair[0];
    if (isDragon(pairTile)) fu += 2;
    if (pairTile === extra.seatWind) fu += 2;
    if (pairTile === extra.prevalentWind) fu += 2;

    for (const m of decomp.melds) {
      if (!isTripletGroup(m)) continue;
      const isClosed = ctx.isTsumo || waitKind !== 'shanpon' || m[0] !== winTile;
      const base = isClosed ? 4 : 2;
      fu += isTerminalOrHonor(m[0]) ? base * 2 : base;
    }
    for (const m of melds) {
      if (m.type === 'pon') fu += isTerminalOrHonor(m.tiles[0]) ? 4 : 2;
      if (m.type === 'open_kong') fu += isTerminalOrHonor(m.tiles[0]) ? 16 : 8;
      if (m.type === 'closed_kong') fu += isTerminalOrHonor(m.tiles[0]) ? 32 : 16;
    }
    if (fu === 20 && !isConcealed && !ctx.isTsumo) fu = 30;
    fu = Math.ceil(fu / 10) * 10;
  }

  let basePoints = fu * Math.pow(2, 2 + totalFan);
  let tierZh = '';
  let tierTw = '';
  let tierEn = '';
  if (totalFan >= 13) {
    basePoints = 8000;
    tierZh = '累计役满 · ';
    tierTw = '累計役滿 · ';
    tierEn = 'Kazoe Yakuman · ';
  } else if (totalFan >= 11) {
    basePoints = 6000;
    tierZh = '三倍满 · ';
    tierTw = '三倍滿 · ';
    tierEn = 'Sanbaiman · ';
  } else if (totalFan >= 8) {
    basePoints = 4000;
    tierZh = '倍满 · ';
    tierTw = '倍滿 · ';
    tierEn = 'Baiman · ';
  } else if (totalFan >= 6) {
    basePoints = 3000;
    tierZh = '跳满 · ';
    tierTw = '跳滿 · ';
    tierEn = 'Haneman · ';
  } else if (basePoints >= 2000 || totalFan === 5) {
    basePoints = 2000;
    tierZh = '满贯 · ';
    tierTw = '滿貫 · ';
    tierEn = 'Mangan · ';
  }

  const pointsLabel = ctx.isTsumo
    ? ctx.isDealer
      ? {
          zh: `${tierZh}${totalFan}番 ${fu}符 · 庄自摸 每家 ${ceil100(basePoints * 2)} 点`,
          'zh-TW': `${tierTw}${totalFan}番 ${fu}符 · 莊自摸 每家 ${ceil100(basePoints * 2)} 點`,
          en: `${tierEn}${totalFan} Han ${fu} Fu · ${ceil100(basePoints * 2)} all`,
        }
      : {
          zh: `${tierZh}${totalFan}番 ${fu}符 · 自摸 ${ceil100(basePoints)}/${ceil100(basePoints * 2)} 点`,
          'zh-TW': `${tierTw}${totalFan}番 ${fu}符 · 自摸 ${ceil100(basePoints)}/${ceil100(basePoints * 2)} 點`,
          en: `${tierEn}${totalFan} Han ${fu} Fu · ${ceil100(basePoints)}/${ceil100(basePoints * 2)}`,
        }
    : {
        zh: `${tierZh}${totalFan}番 ${fu}符 · 荣和 ${ceil100(basePoints * (ctx.isDealer ? 6 : 4))} 点`,
        'zh-TW': `${tierTw}${totalFan}番 ${fu}符 · 榮和 ${ceil100(basePoints * (ctx.isDealer ? 6 : 4))} 點`,
        en: `${tierEn}${totalFan} Han ${fu} Fu · Ron ${ceil100(basePoints * (ctx.isDealer ? 6 : 4))}`,
      };

  return { rule: 'riichi', canWin: true, items, totalValue: totalFan, fu, pointsLabel };
}

function scoreCantonese(
  closedHand: TileCode[],
  winTile: TileCode,
  decomp: WinningDecomposition,
  melds: Meld[],
  extra: ExtraTableInfo,
  ctx: WinContext
): WinScoreResult {
  const items: YakuItem[] = [];
  const isConcealed = melds.every((m) => m.type === 'closed_kong');
  const allTiles = [...closedHand, winTile, ...melds.flatMap(meldToGroup)];
  const allGroups = [...decomp.melds, ...melds.map(meldToGroup)];
  const sequences = allGroups.filter(isSequenceGroup);
  const triplets = allGroups.filter(isTripletGroup);
  const { numberSuitsCount, hasHonors, onlyHonors } = getSuitStats(allTiles);

  if (decomp.pattern === 'thirteen_orphans') {
    items.push(item('十三幺', '十三么', 'Thirteen Orphans', 13, 'fan'));
  } else {
    if (onlyHonors) items.push(item('字一色', '字一色', 'All Honors', 10, 'fan'));
    else if (numberSuitsCount === 1 && !hasHonors)
      items.push(item('清一色', '清一色', 'Full Flush', 7, 'fan'));
    else if (numberSuitsCount === 1 && hasHonors)
      items.push(item('混一色', '混一色', 'Half Flush', 3, 'fan'));

    if (decomp.pattern === 'seven_pairs') {
      items.push(item('七对子', '七對子', 'Seven Pairs', 4, 'fan'));
    } else {
      const dragonTriplets = triplets.filter((g) => isDragon(g[0])).length;
      if (dragonTriplets === 3) items.push(item('大三元', '大三元', 'Big Three Dragons', 8, 'fan'));
      else if (dragonTriplets === 2 && isDragon(decomp.pair[0]))
        items.push(item('小三元', '小三元', 'Little Three Dragons', 5, 'fan'));
      else {
        for (const g of triplets) {
          if (g[0] === '5z') items.push(item('白板刻', '白板刻', 'White Dragon', 1, 'fan'));
          if (g[0] === '6z') items.push(item('发财刻', '發財刻', 'Green Dragon', 1, 'fan'));
          if (g[0] === '7z') items.push(item('红中刻', '紅中刻', 'Red Dragon', 1, 'fan'));
        }
      }
      for (const g of triplets) {
        if (g[0] === extra.seatWind) items.push(item('门风刻', '門風刻', 'Seat Wind', 1, 'fan'));
        if (g[0] === extra.prevalentWind) items.push(item('圈风刻', '圈風刻', 'Round Wind', 1, 'fan'));
      }
      if (allTiles.every(isTerminalOrHonor) && hasHonors && !onlyHonors) {
        items.push(item('花幺九（混老头）', '花么九（混老頭）', 'Terminals & Honors', 4, 'fan'));
      } else if (triplets.length === 4) {
        items.push(item('对对胡', '對對胡', 'All Triplets', 3, 'fan'));
      } else if (sequences.length === 4) {
        items.push(item('平胡', '平胡', 'Common Hand', 1, 'fan'));
      }
    }
  }

  if (isConcealed) items.push(item('门清', '門清', 'Concealed Hand', 1, 'fan'));
  if (ctx.isTsumo) items.push(item('自摸', '自摸', 'Self-Draw', 1, 'fan'));
  if (extra.flowers === 0) items.push(item('无花', '無花', 'No Flowers', 1, 'fan'));
  else items.push(item(`花牌 (${extra.flowers}张)`, `花牌 (${extra.flowers}張)`, `Flowers (${extra.flowers})`, extra.flowers, 'fan'));

  const totalFan = items.reduce((s, y) => s + y.value, 0);
  return {
    rule: 'cantonese',
    canWin: true,
    items,
    totalValue: totalFan,
    pointsLabel: {
      zh: `共 ${totalFan} 番${totalFan >= 8 ? '（爆棚 / 满糊）' : totalFan >= 3 ? '（已过3番起胡）' : '（若打3番起胡则不足）'}`,
      'zh-TW': `共 ${totalFan} 番${totalFan >= 8 ? '（爆棚 / 滿糊）' : totalFan >= 3 ? '（已達3番起胡）' : '（若玩3番起胡則不足）'}`,
      en: `${totalFan} Fan${totalFan >= 8 ? ' (Max Cap)' : totalFan >= 3 ? ' (3+ Fan)' : ''}`,
    },
  };
}

function scoreTaiwan(
  closedHand: TileCode[],
  winTile: TileCode,
  decomp: WinningDecomposition,
  melds: Meld[],
  extra: ExtraTableInfo,
  ctx: WinContext
): WinScoreResult {
  const items: YakuItem[] = [];
  const isConcealed = melds.every((m) => m.type === 'closed_kong');
  const allTiles = [...closedHand, winTile, ...melds.flatMap(meldToGroup)];
  const allGroups = [...decomp.melds, ...melds.map(meldToGroup)];
  const sequences = allGroups.filter(isSequenceGroup);
  const triplets = allGroups.filter(isTripletGroup);
  const { numberSuitsCount, hasHonors, onlyHonors } = getSuitStats(allTiles);
  const waitKind = checkWaitTypeForDecomp(winTile, decomp);

  if (ctx.isDealer) items.push(item('庄家', '莊家', 'Dealer', 1, 'tai'));
  if (isConcealed && ctx.isTsumo) {
    items.push(item('门清一摸三', '門清一摸三', 'Concealed Self-Draw', 3, 'tai'));
  } else {
    if (isConcealed) items.push(item('门清', '門清', 'Concealed', 1, 'tai'));
    if (ctx.isTsumo) items.push(item('自摸', '自摸', 'Self-Draw', 1, 'tai'));
  }

  if (extra.flowers > 0) {
    items.push(item(`花牌 (${extra.flowers}张)`, `花牌 (${extra.flowers}張)`, `Flowers (${extra.flowers})`, extra.flowers, 'tai'));
  }

  if (onlyHonors) items.push(item('字一色', '字一色', 'All Honors', 8, 'tai'));
  else if (numberSuitsCount === 1 && !hasHonors)
    items.push(item('清一色', '清一色', 'Full Flush', 8, 'tai'));
  else if (numberSuitsCount === 1 && hasHonors)
    items.push(item('混一色', '混一色', 'Half Flush', 4, 'tai'));

  const dragonTriplets = triplets.filter((g) => isDragon(g[0])).length;
  if (dragonTriplets === 3) items.push(item('大三元', '大三元', 'Big Three Dragons', 8, 'tai'));
  else if (dragonTriplets === 2 && isDragon(decomp.pair[0]))
    items.push(item('小三元', '小三元', 'Little Three Dragons', 4, 'tai'));
  else {
    for (const g of triplets) {
      if (isDragon(g[0])) items.push(item('三元牌刻', '三元牌刻', 'Dragon Triplet', 1, 'tai'));
    }
  }

  for (const g of triplets) {
    if (g[0] === extra.seatWind) items.push(item('门风台', '門風台', 'Seat Wind', 1, 'tai'));
    if (g[0] === extra.prevalentWind) items.push(item('圈风台', '圈風台', 'Round Wind', 1, 'tai'));
  }

  if (triplets.length === 5) items.push(item('碰碰胡', '碰碰胡', 'All Triplets', 4, 'tai'));
  if (
    isConcealed &&
    sequences.length === 5 &&
    !hasHonors &&
    extra.flowers === 0 &&
    waitKind === 'ryanmen'
  ) {
    items.push(item('平胡', '平胡', 'Pinfu', 2, 'tai'));
  }
  if (waitKind === 'kanchan' || waitKind === 'penchan' || waitKind === 'tanki') {
    items.push(item('独听（边/嵌/单吊）', '獨聽（邊/嵌/單吊）', 'Single Wait', 1, 'tai'));
  }
  if (melds.length === 5 && melds.every((m) => m.type !== 'closed_kong') && !ctx.isTsumo) {
    items.push(item('全求人', '全求人', 'All Melded', 2, 'tai'));
  }

  const totalTai = items.reduce((s, y) => s + y.value, 0);
  return {
    rule: 'taiwan',
    canWin: true,
    items,
    totalValue: totalTai,
    pointsLabel: {
      zh: `1 底 + ${totalTai} 台（若 100/20 则为 ${100 + totalTai * 20} 元）`,
      'zh-TW': `1 底 + ${totalTai} 台（若 100/20 則為 ${100 + totalTai * 20} 元）`,
      en: `Base + ${totalTai} Tai`,
    },
  };
}

function scoreSichuan(
  closedHand: TileCode[],
  winTile: TileCode,
  decomp: WinningDecomposition,
  melds: Meld[],
  ctx: WinContext
): WinScoreResult {
  const items: YakuItem[] = [];
  const allTiles = [...closedHand, winTile, ...melds.flatMap(meldToGroup)];
  const allGroups = [...decomp.melds, ...melds.map(meldToGroup)];
  const triplets = allGroups.filter(isTripletGroup);
  const { numberSuitsCount } = getSuitStats(allTiles);

  const isFlush = numberSuitsCount === 1;
  const isSevenPairs = decomp.pattern === 'seven_pairs';
  const isToitoi = decomp.pattern === 'standard' && triplets.length === 4;

  // Count roots (4 identical tiles across hand + melds) + kongs
  const counts = tilesToCounts(allTiles);
  let genCount = counts.filter((c) => c === 4).length;
  // In 7-pairs, 4-of-a-kind is Dragon 7-Pairs (2 fan base + 1 fan extra = 3 fan), avoid double-counting that root
  const sevenPairFourCount = isSevenPairs ? counts.filter((c) => c === 4).length : 0;

  if (isSevenPairs) {
    if (sevenPairFourCount > 0) {
      items.push(item('龙七对', '龍七對', 'Dragon Seven Pairs', 3, 'fan'));
      genCount = Math.max(0, genCount - 1);
    } else {
      items.push(item('七对', '七對', 'Seven Pairs', 2, 'fan'));
    }
  } else if (isToitoi) {
    if (melds.length === 4 && melds.every((m) => m.type !== 'closed_kong')) {
      items.push(item('金钩钓', '金鉤釣', 'Single Pair Hook', 2, 'fan'));
    } else {
      items.push(item('碰碰胡（大对子）', '碰碰胡（大對子）', 'All Triplets', 1, 'fan'));
    }
  }

  if (isFlush) items.push(item('清一色', '清一色', 'Full Flush', 2, 'fan'));
  if (genCount > 0) items.push(item(`带根 / 杠 ×${genCount}`, `帶根 / 槓 ×${genCount}`, `Roots ×${genCount}`, genCount, 'fan'));
  if (ctx.isTsumo) items.push(item('自摸加番', '自摸加番', 'Self-Draw', 1, 'fan'));

  if (items.length === 0) {
    items.push(item('平胡（素胡）', '平胡（素胡）', 'Basic Win', 0, 'fan'));
  }

  const totalFan = items.reduce((s, y) => s + y.value, 0);
  const mult = Math.pow(2, totalFan);
  return {
    rule: 'sichuan',
    canWin: true,
    items,
    totalValue: totalFan,
    pointsLabel: {
      zh: `${totalFan} 番 · ${mult} 倍底分`,
      'zh-TW': `${totalFan} 番 · ${mult} 倍底分`,
      en: `${totalFan} Fan · ${mult}× Base`,
    },
  };
}

function scoreMcr(
  closedHand: TileCode[],
  winTile: TileCode,
  decomp: WinningDecomposition,
  melds: Meld[],
  extra: ExtraTableInfo,
  ctx: WinContext
): WinScoreResult {
  const items: YakuItem[] = [];
  const isConcealed = melds.every((m) => m.type === 'closed_kong');
  const allTiles = [...closedHand, winTile, ...melds.flatMap(meldToGroup)];
  const allGroups = [...decomp.melds, ...melds.map(meldToGroup)];
  const sequences = allGroups.filter(isSequenceGroup);
  const triplets = allGroups.filter(isTripletGroup);
  const { numberSuitsCount, hasHonors, onlyHonors } = getSuitStats(allTiles);

  if (decomp.pattern === 'thirteen_orphans') {
    items.push(item('十三幺', '十三么', 'Thirteen Orphans', 88, 'fan'));
  } else {
    const dragonTriplets = triplets.filter((g) => isDragon(g[0])).length;
    if (dragonTriplets === 3) items.push(item('大三元', '大三元', 'Big Three Dragons', 88, 'fan'));
    else if (dragonTriplets === 2 && isDragon(decomp.pair[0]))
      items.push(item('小三元', '小三元', 'Little Three Dragons', 64, 'fan'));
    else {
      for (const g of triplets) {
        if (isDragon(g[0])) items.push(item('箭刻', '箭刻', 'Dragon Pung', 2, 'fan'));
      }
    }

    if (onlyHonors) items.push(item('字一色', '字一色', 'All Honors', 64, 'fan'));
    else if (numberSuitsCount === 1 && !hasHonors)
      items.push(item('清一色', '清一色', 'Full Flush', 24, 'fan'));
    else if (numberSuitsCount === 1 && hasHonors)
      items.push(item('混一色', '混一色', 'Half Flush', 6, 'fan'));

    if (decomp.pattern === 'seven_pairs') {
      items.push(item('七对', '七對', 'Seven Pairs', 24, 'fan'));
    } else {
      if (triplets.length === 4) items.push(item('碰碰和', '碰碰和', 'All Pungs', 6, 'fan'));
      if (sequences.length === 4 && !hasHonors) items.push(item('平和', '平和', 'All Chows', 2, 'fan'));
    }

    for (const g of triplets) {
      if (g[0] === extra.seatWind) items.push(item('门风刻', '門風刻', 'Seat Wind', 2, 'fan'));
      if (g[0] === extra.prevalentWind) items.push(item('圈风刻', '圈風刻', 'Prevalent Wind', 2, 'fan'));
    }
    if (allTiles.every((t) => !isTerminalOrHonor(t)))
      items.push(item('断幺', '斷么', 'All Simples', 2, 'fan'));
    if (isConcealed) items.push(item('门前清', '門前清', 'Concealed Hand', 2, 'fan'));
    if (melds.length === 4 && melds.every((m) => m.type !== 'closed_kong') && !ctx.isTsumo)
      items.push(item('全求人', '全求人', 'Melded Hand', 6, 'fan'));
    if (numberSuitsCount === 2) items.push(item('缺一门', '缺一門', 'One Voided Suit', 1, 'fan'));
    if (!hasHonors) items.push(item('无字', '無字', 'No Honors', 1, 'fan'));
  }

  if (ctx.isTsumo) items.push(item('自摸', '自摸', 'Self-Drawn', 1, 'fan'));
  const fanNoFlowers = items.reduce((s, y) => s + y.value, 0);
  if (extra.flowers > 0) {
    items.push(item(`花牌 (${extra.flowers}张)`, `花牌 (${extra.flowers}張)`, `Flowers (${extra.flowers})`, extra.flowers, 'fan'));
  }
  const totalFan = fanNoFlowers + extra.flowers;
  const canWin = fanNoFlowers >= 8;

  return {
    rule: 'mcr',
    canWin,
    items,
    totalValue: totalFan,
    pointsLabel: {
      zh: `共 ${totalFan} 番（基本番 ${fanNoFlowers} 番${canWin ? ' · 已达8番起胡' : ' · 未满8番起胡'}）`,
      'zh-TW': `共 ${totalFan} 番（基本番 ${fanNoFlowers} 番${canWin ? ' · 已達8番起胡' : ' · 未滿8番起胡'}）`,
      en: `${totalFan} Fan (${fanNoFlowers} base${canWin ? ' · Valid 8+ Fan' : ' · Below 8 Fan min'})`,
    },
    warning: canWin
      ? undefined
      : {
          zh: '国标麻将需基本番 ≥ 8 番起胡（花牌不计入起胡番）。',
          'zh-TW': '國標麻將需基本番 ≥ 8 番起胡（花牌不計入起胡番）。',
          en: 'MCR requires at least 8 base Fan (flowers excluded).',
        },
  };
}

export function scoreWinningHand(params: {
  closedHand: TileCode[];
  winTile: TileCode;
  decompositions: WinningDecomposition[];
  rule: RuleId;
  melds: Meld[];
  extra: ExtraTableInfo;
  context: WinContext;
}): WinScoreResult {
  const { closedHand, winTile, decompositions, rule, melds, extra, context } = params;
  let best: WinScoreResult | null = null;

  for (const decomp of decompositions) {
    let res: WinScoreResult;
    if (rule === 'riichi') res = scoreRiichi(closedHand, winTile, decomp, melds, extra, context);
    else if (rule === 'cantonese')
      res = scoreCantonese(closedHand, winTile, decomp, melds, extra, context);
    else if (rule === 'taiwan')
      res = scoreTaiwan(closedHand, winTile, decomp, melds, extra, context);
    else if (rule === 'sichuan') res = scoreSichuan(closedHand, winTile, decomp, melds, context);
    else res = scoreMcr(closedHand, winTile, decomp, melds, extra, context);

    if (!best || (res.canWin && !best.canWin) || (res.canWin === best.canWin && res.totalValue > best.totalValue)) {
      best = res;
    }
  }

  return (
    best ?? {
      rule,
      canWin: false,
      items: [],
      totalValue: 0,
      pointsLabel: { zh: '0', 'zh-TW': '0', en: '0' },
    }
  );
}
