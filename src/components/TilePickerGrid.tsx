import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MAHJONG_RULES } from '../engine/rules';
import { ALL_TILES, getTileSuit } from '../engine/tiles';
import { RuleId, Suit, TileCode } from '../engine/types';
import { Language } from '../i18n/translations';
import { THEME } from '../theme/theme';
import { MahjongTile } from './MahjongTile';

interface TilePickerGridProps {
  rule: RuleId;
  lang: Language;
  selectedTiles?: TileCode[];
  countsMap?: Record<string, number>;
  maxPerTile?: number;
  size?: 'sm' | 'md';
  onTilePress: (tile: TileCode) => void;
}

const SUIT_LABELS: Record<Suit, { zh: string; 'zh-TW': string; en: string }> = {
  m: { zh: '万子', 'zh-TW': '萬子', en: 'Characters (Man)' },
  p: { zh: '筒子', 'zh-TW': '筒子', en: 'Dots (Pin)' },
  s: { zh: '条子', 'zh-TW': '條子', en: 'Bamboo (Sou)' },
  z: { zh: '字牌', 'zh-TW': '字牌', en: 'Honors' },
};

export function TilePickerGrid({
  rule,
  lang,
  selectedTiles = [],
  countsMap = {},
  maxPerTile = 4,
  size = 'sm',
  onTilePress,
}: TilePickerGridProps) {
  const def = MAHJONG_RULES[rule];
  const suits: Suit[] = def.allowHonors ? ['m', 'p', 's', 'z'] : ['m', 'p', 's'];

  return (
    <View style={styles.container}>
      {suits.map((suit) => {
        const suitTiles = ALL_TILES.filter((t) => getTileSuit(t) === suit);
        return (
          <View key={suit} style={styles.suitBlock}>
            <Text style={styles.suitLabel}>{SUIT_LABELS[suit][lang]}</Text>
            <View style={styles.tileRow}>
              {suitTiles.map((tile) => {
                const count = countsMap[tile] ?? 0;
                const isSelected = selectedTiles.includes(tile);
                const disabled = count >= maxPerTile;
                return (
                  <MahjongTile
                    key={tile}
                    tile={tile}
                    size={size}
                    selected={isSelected}
                    disabled={disabled}
                    badge={count > 0 ? `×${count}` : undefined}
                    onPress={() => onTilePress(tile)}
                  />
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  suitBlock: {
    backgroundColor: THEME.bgDeep,
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
  },
  suitLabel: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
  },
  tileRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
});
