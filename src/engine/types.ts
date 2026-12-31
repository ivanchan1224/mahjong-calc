export type Suit = 'm' | 'p' | 's' | 'z';

export type TileCode =
  | '1m' | '2m' | '3m' | '4m' | '5m' | '6m' | '7m' | '8m' | '9m'
  | '1p' | '2p' | '3p' | '4p' | '5p' | '6p' | '7p' | '8p' | '9p'
  | '1s' | '2s' | '3s' | '4s' | '5s' | '6s' | '7s' | '8s' | '9s'
  | '1z' | '2z' | '3z' | '4z' | '5z' | '6z' | '7z';

export type RuleId = 'riichi' | 'mcr' | 'cantonese' | 'sichuan' | 'taiwan';

export type MeldType = 'chi' | 'pon' | 'open_kong' | 'closed_kong';

export interface Meld {
  id: string;
  type: MeldType;
  tiles: TileCode[];
}

export interface ExtraTableInfo {
  flowers: number;
  seatWind: '1z' | '2z' | '3z' | '4z';
  prevalentWind: '1z' | '2z' | '3z' | '4z';
  declaredMissingSuit?: 'm' | 'p' | 's';
}

export type WinningPattern = 'standard' | 'seven_pairs' | 'thirteen_orphans';

export interface WinningDecomposition {
  pattern: WinningPattern;
  pair: TileCode[];
  melds: TileCode[][];
}

export type WaitKind =
  | 'ryanmen'
  | 'kanchan'
  | 'penchan'
  | 'shanpon'
  | 'tanki'
  | 'seven_pairs'
  | 'thirteen_orphans';

export interface WaitInfo {
  tile: TileCode;
  remaining: number;
  decompositions: WinningDecomposition[];
  waitKinds: WaitKind[];
}

export interface WaitAnalysisResult {
  rule: RuleId;
  isTenpai: boolean;
  waits: WaitInfo[];
  totalRemaining: number;
  expectedHandCount: number;
  actualHandCount: number;
  missingSuitViolated?: boolean;
  honorsViolated?: boolean;
  errorReason?: 'invalid_count' | 'missing_suit' | 'honors_not_allowed';
}

export interface DiscardSuggestion {
  discard: TileCode;
  waits: WaitInfo[];
  totalRemaining: number;
  waitCount: number;
}

export interface ShantenSuggestion {
  discard: TileCode;
  shanten: number;
  ukeireTiles: { tile: TileCode; remaining: number }[];
  totalUkeire: number;
}

export interface FullCalculatorResult {
  mode: 'tenpai' | 'discard' | 'shanten' | 'invalid';
  tenpaiResult?: WaitAnalysisResult;
  discardSuggestions?: DiscardSuggestion[];
  currentShanten?: number;
  shantenSuggestions?: ShantenSuggestion[];
  notes: string[];
}

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface PracticeQuestion {
  id: string;
  rule: RuleId;
  difficulty: Difficulty;
  hand: TileCode[];
  waits: WaitInfo[];
  totalRemaining: number;
}
