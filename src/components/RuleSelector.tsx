import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getRuleShortName, MAHJONG_RULES, RULE_ORDER } from '../engine/rules';
import { RuleId } from '../engine/types';
import { Language } from '../i18n/translations';
import { THEME } from '../theme/theme';

interface RuleSelectorProps {
  selectedRule: RuleId;
  onSelect: (rule: RuleId) => void;
  lang: Language;
}

export function RuleSelector({ selectedRule, onSelect, lang }: RuleSelectorProps) {
  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {RULE_ORDER.map((ruleId) => {
          const def = MAHJONG_RULES[ruleId];
          const active = ruleId === selectedRule;
          return (
            <TouchableOpacity
              key={ruleId}
              style={[styles.pill, active && styles.pillActive]}
              onPress={() => onSelect(ruleId)}
              activeOpacity={0.8}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>
                {getRuleShortName(ruleId, lang)}
              </Text>
              <Text style={[styles.pillSub, active && styles.pillSubActive]}>
                {def.baseHandSize}
                {lang === 'zh' ? '张' : lang === 'zh-TW' ? '張' : 't'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 6,
  },
  row: {
    paddingHorizontal: 12,
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: THEME.bgDeep,
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
  },
  pillActive: {
    backgroundColor: THEME.goldSoftBg,
    borderColor: THEME.gold,
  },
  pillText: {
    color: THEME.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  pillTextActive: {
    color: THEME.goldBright,
  },
  pillSub: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  pillSubActive: {
    color: THEME.gold,
  },
});
