import { Suit, TileCode } from './types';

export const ALL_TILES: TileCode[] = [
  '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m',
  '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p',
  '1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s',
  '1z', '2z', '3z', '4z', '5z', '6z', '7z',
];

export const SUIT_TILES: TileCode[] = ALL_TILES.slice(0, 27);
export const HONOR_TILES: TileCode[] = ALL_TILES.slice(27);
export const TERMINAL_AND_HONOR_INDICES = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

const TILE_TO_INDEX = new Map<TileCode, number>(ALL_TILES.map((t, i) => [t, i]));

export function tileToIndex(tile: TileCode): number {
  const idx = TILE_TO_INDEX.get(tile);
  if (idx === undefined) {
    throw new Error(`Invalid tile code: ${tile}`);
  }
  return idx;
}

export function indexToTile(index: number): TileCode {
  const tile = ALL_TILES[index];
  if (!tile) {
    throw new Error(`Invalid tile index: ${index}`);
  }
  return tile;
}

export function getTileSuit(tile: TileCode): Suit {
  return tile[1] as Suit;
}

export function getTileNumber(tile: TileCode): number {
  return Number(tile[0]);
}

export function sortTiles(tiles: TileCode[]): TileCode[] {
  return [...tiles].sort((a, b) => tileToIndex(a) - tileToIndex(b));
}

export function tilesToCounts(tiles: TileCode[]): number[] {
  const counts = new Array<number>(34).fill(0);
  for (const t of tiles) {
    counts[tileToIndex(t)] += 1;
  }
  return counts;
}

export function countsToTiles(counts: number[]): TileCode[] {
  const out: TileCode[] = [];
  for (let i = 0; i < 34; i++) {
    for (let c = 0; c < counts[i]; c++) {
      out.push(ALL_TILES[i]);
    }
  }
  return out;
}

export function parseTileString(input: string): TileCode[] {
  const cleaned = input.trim().toLowerCase().replace(/\s+/g, '');
  const result: TileCode[] = [];
  let buffer: string[] = [];

  for (const ch of cleaned) {
    if (ch >= '1' && ch <= '9') {
      buffer.push(ch);
    } else if (ch === 'm' || ch === 'p' || ch === 's' || ch === 'z') {
      for (const num of buffer) {
        if (ch === 'z' && Number(num) > 7) continue;
        result.push(`${num}${ch}` as TileCode);
      }
      buffer = [];
    }
  }
  return result;
}

export function formatTilesCompact(tiles: TileCode[]): string {
  const sorted = sortTiles(tiles);
  let out = '';
  let currentSuit: Suit | null = null;
  let nums = '';
  for (const t of sorted) {
    const suit = getTileSuit(t);
    const num = t[0];
    if (suit !== currentSuit) {
      if (currentSuit && nums) {
        out += nums + currentSuit;
      }
      currentSuit = suit;
      nums = num;
    } else {
      nums += num;
    }
  }
  if (currentSuit && nums) {
    out += nums + currentSuit;
  }
  return out;
}

const HONOR_NAMES_ZH: Record<string, string> = {
  '1z': '东',
  '2z': '南',
  '3z': '西',
  '4z': '北',
  '5z': '白',
  '6z': '发',
  '7z': '中',
};

const HONOR_NAMES_ZH_TW: Record<string, string> = {
  '1z': '東',
  '2z': '南',
  '3z': '西',
  '4z': '北',
  '5z': '白',
  '6z': '發',
  '7z': '中',
};

const HONOR_NAMES_EN: Record<string, string> = {
  '1z': 'East',
  '2z': 'South',
  '3z': 'West',
  '4z': 'North',
  '5z': 'White',
  '6z': 'Green',
  '7z': 'Red',
};

const SUIT_NAMES_ZH: Record<Suit, string> = {
  m: '万',
  p: '筒',
  s: '条',
  z: '',
};

const SUIT_NAMES_ZH_TW: Record<Suit, string> = {
  m: '萬',
  p: '筒',
  s: '條',
  z: '',
};

const SUIT_NAMES_EN: Record<Suit, string> = {
  m: 'm',
  p: 'p',
  s: 's',
  z: '',
};

export function getTileLabel(tile: TileCode, lang: 'zh' | 'zh-TW' | 'en'): string {
  const suit = getTileSuit(tile);
  if (suit === 'z') {
    if (lang === 'zh') return HONOR_NAMES_ZH[tile];
    if (lang === 'zh-TW') return HONOR_NAMES_ZH_TW[tile];
    return HONOR_NAMES_EN[tile];
  }
  const suffix =
    lang === 'zh'
      ? SUIT_NAMES_ZH[suit]
      : lang === 'zh-TW'
        ? SUIT_NAMES_ZH_TW[suit]
        : SUIT_NAMES_EN[suit];
  return `${tile[0]}${suffix}`;
}
