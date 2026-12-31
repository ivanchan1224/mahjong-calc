import { sortTiles } from '../engine/tiles';
import { Meld, RuleId, TileCode } from '../engine/types';
import { isSupabaseConfigured, supabase } from './supabase';

export interface VisionRecognitionResult {
  tiles: TileCode[];
  melds: Meld[];
  flowers: number;
  source: 'cloud' | 'demo';
  message?: string;
}

const DEMO_HANDS: Record<RuleId, { tiles: TileCode[]; melds: Meld[]; flowers: number }> = {
  riichi: {
    tiles: ['2m', '3m', '4m', '5m', '6m', '7m', '8m', '3p', '4p', '5p', '6s', '6s', '6s'],
    melds: [],
    flowers: 0,
  },
  mcr: {
    tiles: ['1m', '2m', '3m', '4p', '5p', '6p', '4s', '5s', '6s', '7s', '7s'],
    melds: [{ id: 'demo-1', type: 'pon', tiles: ['5z', '5z', '5z'] }],
    flowers: 2,
  },
  cantonese: {
    tiles: ['2m', '3m', '4m', '5m', '6m', '7m', '3p', '4p', '5p', '6z', '6z', '7z', '7z'],
    melds: [],
    flowers: 1,
  },
  sichuan: {
    tiles: ['1m', '1m', '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '9m', '9m'],
    melds: [],
    flowers: 0,
  },
  taiwan: {
    tiles: ['1m', '2m', '3m', '4m', '5m', '6m', '2p', '3p', '4p', '5s', '6s', '7s', '1z', '1z', '7s', '8s'],
    melds: [],
    flowers: 3,
  },
};

export async function recognizeMahjongImage(params: {
  base64?: string;
  mimeType?: string;
  rule: RuleId;
}): Promise<VisionRecognitionResult> {
  if (isSupabaseConfigured && supabase && params.base64) {
    try {
      const { data, error } = await supabase.functions.invoke('recognize-mahjong', {
        body: {
          imageBase64: params.base64,
          mimeType: params.mimeType ?? 'image/jpeg',
          rule: params.rule,
        },
      });
      if (!error && data && Array.isArray(data.tiles)) {
        return {
          tiles: sortTiles(data.tiles as TileCode[]),
          melds: Array.isArray(data.melds) ? (data.melds as Meld[]) : [],
          flowers: typeof data.flowers === 'number' ? data.flowers : 0,
          source: 'cloud',
        };
      }
    } catch {
      // Fall through to demo/manual fallback cleanly
    }
  }

  const demo = DEMO_HANDS[params.rule];
  return {
    tiles: sortTiles(demo.tiles),
    melds: demo.melds,
    flowers: demo.flowers,
    source: 'demo',
  };
}
