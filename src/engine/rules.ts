import { RuleId, Suit, TileCode } from './types';

export interface RuleDefinition {
  id: RuleId;
  nameZh: string;
  nameZhTw: string;
  nameEn: string;
  shortZh: string;
  shortZhTw: string;
  shortEn: string;
  baseHandSize: 13 | 16;
  meldsNeeded: 4 | 5;
  allowHonors: boolean;
  allowFlowers: boolean;
  allowChi: boolean;
  allowSevenPairs: boolean;
  allowFourOfAKindInSevenPairs: boolean;
  allowThirteenOrphans: boolean;
  requireMissingSuit: boolean;
  descriptionZh: string;
  descriptionZhTw: string;
  descriptionEn: string;
}

export const MAHJONG_RULES: Record<RuleId, RuleDefinition> = {
  riichi: {
    id: 'riichi',
    nameZh: '日本麻将（立直）',
    nameZhTw: '日本麻將（立直）',
    nameEn: 'Riichi Mahjong (JP)',
    shortZh: '日麻',
    shortZhTw: '日麻',
    shortEn: 'Riichi',
    baseHandSize: 13,
    meldsNeeded: 4,
    allowHonors: true,
    allowFlowers: false,
    allowChi: true,
    allowSevenPairs: true,
    allowFourOfAKindInSevenPairs: false,
    allowThirteenOrphans: true,
    requireMissingSuit: false,
    descriptionZh: '13张手牌，含字牌，无花牌，支持七对子（不可重复）与国士无双。',
    descriptionZhTw: '13張手牌，含字牌，無花牌，支援七對子（不可重複）與國士無雙。',
    descriptionEn: '13 tiles with honors, no flowers. Supports distinct Seven Pairs & Kokushi.',
  },
  mcr: {
    id: 'mcr',
    nameZh: '中国国标 / 大众麻将',
    nameZhTw: '中國國標 / 大眾麻將',
    nameEn: 'Chinese Official (MCR)',
    shortZh: '国标',
    shortZhTw: '國標',
    shortEn: 'MCR',
    baseHandSize: 13,
    meldsNeeded: 4,
    allowHonors: true,
    allowFlowers: true,
    allowChi: true,
    allowSevenPairs: true,
    allowFourOfAKindInSevenPairs: true,
    allowThirteenOrphans: true,
    requireMissingSuit: false,
    descriptionZh: '13张手牌，含字牌与花牌，支持七对（含四归一）与十三幺。',
    descriptionZhTw: '13張手牌，含字牌與花牌，支援七對（含四歸一）與十三么。',
    descriptionEn: '13 tiles with honors & flowers. Supports Seven Pairs and Thirteen Orphans.',
  },
  cantonese: {
    id: 'cantonese',
    nameZh: '广东 / 香港麻将',
    nameZhTw: '廣東 / 香港麻將',
    nameEn: 'Cantonese / HK Mahjong',
    shortZh: '粤港',
    shortZhTw: '粵港',
    shortEn: 'HK/GD',
    baseHandSize: 13,
    meldsNeeded: 4,
    allowHonors: true,
    allowFlowers: true,
    allowChi: true,
    allowSevenPairs: true,
    allowFourOfAKindInSevenPairs: true,
    allowThirteenOrphans: true,
    requireMissingSuit: false,
    descriptionZh: '13张手牌，含字牌与8张花牌，支持吃碰杠与常见特殊胡型。',
    descriptionZhTw: '13張手牌，含字牌與8張花牌，支援吃碰槓與常見特殊胡型。',
    descriptionEn: '13 tiles with honors & 8 flowers. Supports Chi/Pon/Kong & special hands.',
  },
  sichuan: {
    id: 'sichuan',
    nameZh: '四川麻将（血战到底）',
    nameZhTw: '四川麻將（血戰到底）',
    nameEn: 'Sichuan Mahjong (Bloody)',
    shortZh: '川麻',
    shortZhTw: '川麻',
    shortEn: 'Sichuan',
    baseHandSize: 13,
    meldsNeeded: 4,
    allowHonors: false,
    allowFlowers: false,
    allowChi: false,
    allowSevenPairs: true,
    allowFourOfAKindInSevenPairs: true,
    allowThirteenOrphans: false,
    requireMissingSuit: true,
    descriptionZh: '13张万筒条（无字牌、不可吃），胡牌必须缺一门，支持龙七对。',
    descriptionZhTw: '13張萬筒條（無字牌、不可吃），胡牌必須缺一門，支援龍七對。',
    descriptionEn: '13 suited tiles only (no honors, no Chi). Must lack 1 suit; supports Dragon 7-Pairs.',
  },
  taiwan: {
    id: 'taiwan',
    nameZh: '台湾 16 张麻将',
    nameZhTw: '台灣 16 張麻將',
    nameEn: 'Taiwanese 16-Tile',
    shortZh: '台麻',
    shortZhTw: '台麻',
    shortEn: 'TW 16',
    baseHandSize: 16,
    meldsNeeded: 5,
    allowHonors: true,
    allowFlowers: true,
    allowChi: true,
    allowSevenPairs: false,
    allowFourOfAKindInSevenPairs: false,
    allowThirteenOrphans: false,
    requireMissingSuit: false,
    descriptionZh: '16张手牌（5面子1将），含字牌与花牌，标准吃碰杠胡型。',
    descriptionZhTw: '16張手牌（5面子1將），含字牌與花牌，標準吃碰槓胡型。',
    descriptionEn: '16 tiles (5 melds + 1 pair) with honors & flowers.',
  },
};

export function getRuleShortName(rule: RuleId, lang: 'zh' | 'zh-TW' | 'en'): string {
  const def = MAHJONG_RULES[rule];
  return lang === 'zh' ? def.shortZh : lang === 'zh-TW' ? def.shortZhTw : def.shortEn;
}

export const RULE_ORDER: RuleId[] = ['riichi', 'mcr', 'cantonese', 'sichuan', 'taiwan'];

export function getAllowedSuitsForRule(rule: RuleId): Suit[] {
  return MAHJONG_RULES[rule].allowHonors ? ['m', 'p', 's', 'z'] : ['m', 'p', 's'];
}

export function isTileAllowedInRule(tile: TileCode, rule: RuleId): boolean {
  const suit = tile[1] as Suit;
  if (suit === 'z' && !MAHJONG_RULES[rule].allowHonors) {
    return false;
  }
  return true;
}
