import * as ImagePicker from 'expo-image-picker';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MahjongTile } from '../components/MahjongTile';
import { RuleSelector } from '../components/RuleSelector';
import { TilePickerGrid } from '../components/TilePickerGrid';
import { useApp } from '../context/AppContext';
import { MAHJONG_RULES } from '../engine/rules';
import { scoreWinningHand, WinContext } from '../engine/scorer';
import { calculateDiscardAdvice } from '../engine/solver';
import { getTileLabel, getTileNumber, getTileSuit, sortTiles, tilesToCounts } from '../engine/tiles';
import { ExtraTableInfo, Meld, MeldType, Suit, TileCode } from '../engine/types';
import { recognizeMahjongImage } from '../services/visionService';
import { THEME } from '../theme/theme';
import { showNotice } from '../utils/notice';

const WINDS: Array<'1z' | '2z' | '3z' | '4z'> = ['1z', '2z', '3z', '4z'];

export function CalculatorScreen() {
  const { lang, t, selectedRule, setSelectedRule } = useApp();
  const ruleDef = MAHJONG_RULES[selectedRule];

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [recognizing, setRecognizing] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  const [closedHand, setClosedHand] = useState<TileCode[]>([]);
  const [melds, setMelds] = useState<Meld[]>([]);
  const [extra, setExtra] = useState<ExtraTableInfo>({
    flowers: 0,
    seatWind: '1z',
    prevalentWind: '1z',
    declaredMissingSuit: undefined,
  });
  const [winCtx, setWinCtx] = useState<WinContext>({
    isTsumo: true,
    isRiichi: false,
    isDealer: false,
    doraCount: 0,
  });

  // Add Meld Modal
  const [meldModalOpen, setMeldModalOpen] = useState(false);
  const [pendingMeldType, setPendingMeldType] = useState<MeldType>('pon');

  // Count how many of each tile are used across closed hand + melds
  const usedCountsMap = useMemo(() => {
    const all = [...closedHand, ...melds.flatMap((m) => m.tiles)];
    const arr = tilesToCounts(all);
    const map: Record<string, number> = {};
    all.forEach((tile) => {
      const suit = getTileSuit(tile);
      const num = getTileNumber(tile);
      const idx =
        suit === 'm' ? num - 1 : suit === 'p' ? 9 + num - 1 : suit === 's' ? 18 + num - 1 : 27 + num - 1;
      map[tile] = arr[idx];
    });
    return map;
  }, [closedHand, melds]);

  const analysis = useMemo(() => {
    if (closedHand.length === 0) return null;
    return calculateDiscardAdvice(closedHand, selectedRule, melds, extra);
  }, [closedHand, selectedRule, melds, extra]);

  const handleRuleChange = (rule: typeof selectedRule) => {
    setSelectedRule(rule);
    if (!MAHJONG_RULES[rule].allowChi && pendingMeldType === 'chi') {
      setPendingMeldType('pon');
    }
    if (!MAHJONG_RULES[rule].allowHonors) {
      setClosedHand((prev) => prev.filter((tile) => getTileSuit(tile) !== 'z'));
      setMelds((prev) => prev.filter((m) => !m.tiles.some((tile) => getTileSuit(tile) === 'z')));
    }
  };

  const runRecognition = async (base64?: string, mimeType?: string) => {
    setRecognizing(true);
    setScanNotice(null);
    try {
      const res = await recognizeMahjongImage({ base64, mimeType, rule: selectedRule });
      setClosedHand(res.tiles);
      setMelds(res.melds);
      setExtra((prev) => ({ ...prev, flowers: res.flowers }));
      setScanNotice(
        res.source === 'cloud' ? t.calculator.recognitionDone : t.calculator.recognitionFallback
      );
    } finally {
      setRecognizing(false);
    }
  };

  const handleWebFilePick = (useCamera: boolean) => {
    if (typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (useCamera) {
      input.setAttribute('capture', 'environment');
    }
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const objectUrl = URL.createObjectURL(file);
      setImageUri(objectUrl);
      const reader = new FileReader();
      reader.onload = async () => {
        const resultStr = typeof reader.result === 'string' ? reader.result : '';
        const base64 = resultStr.includes(',') ? resultStr.split(',')[1] : undefined;
        await runRecognition(base64, file.type || 'image/jpeg');
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handlePickImage = async (useCamera: boolean) => {
    if (Platform.OS === 'web') {
      handleWebFilePick(useCamera);
      return;
    }

    try {
      const perm = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!perm.granted) {
        showNotice(
          lang === 'zh' ? '需要权限' : lang === 'zh-TW' ? '需要權限' : 'Permission required',
          lang === 'zh'
            ? '请在系统设置中允许访问相机或相册，或使用下方手动/示例录入。'
            : lang === 'zh-TW'
              ? '請在系統設定中允許存取相機或相簿，或使用下方手動/範例輸入。'
              : 'Please grant camera/photo permissions in settings.'
        );
        return;
      }

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({ base64: true, quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.7 });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setImageUri(asset.uri);
        await runRecognition(asset.base64 ?? undefined, asset.mimeType ?? 'image/jpeg');
      }
    } catch {
      showNotice(
        lang === 'zh' ? '操作失败' : lang === 'zh-TW' ? '操作失敗' : 'Error',
        lang === 'zh'
          ? '无法打开相机或相册。'
          : lang === 'zh-TW'
            ? '無法開啟相機或相簿。'
            : 'Unable to open camera or gallery.'
      );
    }
  };

  const addTileToHand = (tile: TileCode) => {
    const maxTotal = ruleDef.baseHandSize + 1 - melds.length * 3;
    if (closedHand.length >= maxTotal) return;
    if ((usedCountsMap[tile] ?? 0) >= 4) return;
    setClosedHand((prev) => sortTiles([...prev, tile]));
  };

  const removeTileAtIndex = (index: number) => {
    setClosedHand((prev) => [...prev.slice(0, index), ...prev.slice(index + 1)]);
  };

  const addMeldFromTile = (baseTile: TileCode) => {
    const suit = getTileSuit(baseTile);
    const num = getTileNumber(baseTile);
    let tiles: TileCode[] = [];

    if (pendingMeldType === 'chi') {
      if (suit === 'z') return;
      const start = Math.min(num, 7);
      tiles = [
        `${start}${suit}` as TileCode,
        `${start + 1}${suit}` as TileCode,
        `${start + 2}${suit}` as TileCode,
      ];
    } else if (pendingMeldType === 'pon') {
      tiles = [baseTile, baseTile, baseTile];
    } else {
      tiles = [baseTile, baseTile, baseTile, baseTile];
    }

    // Validate max 4 per tile
    const tempCounts: Record<string, number> = { ...usedCountsMap };
    for (const tile of tiles) {
      tempCounts[tile] = (tempCounts[tile] ?? 0) + 1;
      if (tempCounts[tile] > 4) {
        showNotice(
          lang === 'zh' ? '数量超出限制' : lang === 'zh-TW' ? '數量超出限制' : 'Tile limit reached',
          lang === 'zh'
            ? '同一种牌最多只能有 4 张。'
            : lang === 'zh-TW'
              ? '同一種牌最多只能有 4 張。'
              : 'Cannot exceed 4 copies of a tile.'
        );
        return;
      }
    }

    setMelds((prev) => [
      ...prev,
      { id: `meld-${Date.now()}-${Math.random()}`, type: pendingMeldType, tiles },
    ]);
    setMeldModalOpen(false);
  };

  const expectedTenpai = ruleDef.baseHandSize - melds.length * 3;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{t.calculator.title}</Text>

      <RuleSelector selectedRule={selectedRule} onSelect={handleRuleChange} lang={lang} />

      {/* Camera / Gallery / Demo Scan Row */}
      <View style={styles.scanBtnRow}>
        <TouchableOpacity style={styles.scanBtn} onPress={() => handlePickImage(true)}>
          <Text style={styles.scanBtnIcon}>📷</Text>
          <Text style={styles.scanBtnText}>{t.calculator.takePhoto}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.scanBtn} onPress={() => handlePickImage(false)}>
          <Text style={styles.scanBtnIcon}>🖼️</Text>
          <Text style={styles.scanBtnText}>{t.calculator.pickImage}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.scanBtnOutline} onPress={() => runRecognition()}>
          <Text style={styles.scanBtnIcon}>✨</Text>
          <Text style={styles.scanBtnOutlineText}>{t.calculator.loadDemo}</Text>
        </TouchableOpacity>
      </View>

      {imageUri && (
        <View style={styles.previewCard}>
          <Image source={{ uri: imageUri }} style={styles.previewImg} resizeMode="contain" />
        </View>
      )}

      {recognizing && (
        <View style={styles.loadingBanner}>
          <ActivityIndicator color={THEME.goldBright} />
          <Text style={styles.loadingText}>{t.calculator.recognizing}</Text>
        </View>
      )}

      {scanNotice && !recognizing && (
        <View style={styles.noticeBanner}>
          <Text style={styles.noticeText}>{scanNotice}</Text>
        </View>
      )}

      {/* Closed Hand Display */}
      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <Text style={styles.panelTitle}>
            {t.calculator.closedHand} ({closedHand.length}/{expectedTenpai} or {expectedTenpai + 1})
          </Text>
          <View style={styles.headerActions}>
            {closedHand.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setClosedHand([]);
                  setMelds([]);
                  setImageUri(null);
                }}
              >
                <Text style={styles.clearLink}>{t.common.clear}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {closedHand.length > 0 ? (
          <>
            <View style={styles.handWrap}>
              {closedHand.map((tile, idx) => (
                <MahjongTile
                  key={`${tile}-${idx}`}
                  tile={tile}
                  size="sm"
                  onPress={() => removeTileAtIndex(idx)}
                />
              ))}
            </View>
            <Text style={styles.helperText}>{t.calculator.tapToRemove}</Text>
          </>
        ) : (
          <Text style={styles.emptyHint}>{t.calculator.tileKeyboard}</Text>
        )}
      </View>

      {/* Melds (Chi / Pon / Kong) */}
      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <Text style={styles.panelTitle}>
            {t.calculator.meldsTitle} ({melds.length})
          </Text>
          <TouchableOpacity
            style={styles.smallAddBtn}
            onPress={() => setMeldModalOpen(true)}
            disabled={melds.length >= ruleDef.meldsNeeded}
          >
            <Text style={styles.smallAddBtnText}>+ {t.calculator.addMeld}</Text>
          </TouchableOpacity>
        </View>
        {melds.length > 0 && (
          <View style={styles.meldsList}>
            {melds.map((m) => (
              <TouchableOpacity
                key={m.id}
                style={styles.meldChip}
                onPress={() => setMelds((prev) => prev.filter((item) => item.id !== m.id))}
              >
                <Text style={styles.meldTypeBadge}>{t.calculator.meldTypes[m.type]}</Text>
                <View style={styles.meldTilesRow}>
                  {m.tiles.map((tile, idx) => (
                    <MahjongTile key={`${tile}-${idx}`} tile={tile} size="xs" />
                  ))}
                </View>
                <Text style={styles.removeX}>✕</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Flowers / Winds / Missing Suit */}
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>{t.calculator.flowersAndWinds}</Text>

        {ruleDef.allowFlowers && (
          <View style={styles.optionRow}>
            <Text style={styles.optionLabel}>{t.calculator.flowerCount}</Text>
            <View style={styles.stepper}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setExtra((p) => ({ ...p, flowers: Math.max(0, p.flowers - 1) }))}
              >
                <Text style={styles.stepBtnText}>-</Text>
              </TouchableOpacity>
              <Text style={styles.stepVal}>{extra.flowers}</Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setExtra((p) => ({ ...p, flowers: Math.min(8, p.flowers + 1) }))}
              >
                <Text style={styles.stepBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {ruleDef.allowHonors && (
          <>
            <View style={styles.optionRow}>
              <Text style={styles.optionLabel}>{t.calculator.seatWind}</Text>
              <View style={styles.windChips}>
                {WINDS.map((w) => (
                  <TouchableOpacity
                    key={w}
                    style={[styles.miniChip, extra.seatWind === w && styles.miniChipActive]}
                    onPress={() => setExtra((p) => ({ ...p, seatWind: w }))}
                  >
                    <Text
                      style={[
                        styles.miniChipText,
                        extra.seatWind === w && styles.miniChipTextActive,
                      ]}
                    >
                      {getTileLabel(w, lang)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={styles.optionRow}>
              <Text style={styles.optionLabel}>{t.calculator.prevalentWind}</Text>
              <View style={styles.windChips}>
                {WINDS.map((w) => (
                  <TouchableOpacity
                    key={w}
                    style={[styles.miniChip, extra.prevalentWind === w && styles.miniChipActive]}
                    onPress={() => setExtra((p) => ({ ...p, prevalentWind: w }))}
                  >
                    <Text
                      style={[
                        styles.miniChipText,
                        extra.prevalentWind === w && styles.miniChipTextActive,
                      ]}
                    >
                      {getTileLabel(w, lang)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </>
        )}

        {ruleDef.requireMissingSuit && (
          <View style={styles.optionRow}>
            <Text style={styles.optionLabel}>{t.calculator.declaredMissingSuit}</Text>
            <View style={styles.windChips}>
              {([undefined, 'm', 'p', 's'] as Array<Suit | undefined>).map((s) => (
                <TouchableOpacity
                  key={s ?? 'none'}
                  style={[styles.miniChip, extra.declaredMissingSuit === s && styles.miniChipActive]}
                  onPress={() =>
                    setExtra((p) => ({
                      ...p,
                      declaredMissingSuit: s as ExtraTableInfo['declaredMissingSuit'],
                    }))
                  }
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      extra.declaredMissingSuit === s && styles.miniChipTextActive,
                    ]}
                  >
                    {s === undefined
                      ? t.calculator.none
                      : s === 'm'
                        ? lang === 'zh'
                          ? '万'
                          : lang === 'zh-TW'
                            ? '萬'
                            : 'Man'
                        : s === 'p'
                          ? lang !== 'en'
                            ? '筒'
                            : 'Pin'
                          : lang === 'zh'
                            ? '条'
                            : lang === 'zh-TW'
                              ? '條'
                              : 'Sou'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </View>

      {/* Win Scoring Options */}
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>{t.calculator.winSettingsTitle}</Text>
        <View style={styles.winToggleWrap}>
          <TouchableOpacity
            style={[styles.miniChip, winCtx.isTsumo && styles.miniChipActive]}
            onPress={() => setWinCtx((p) => ({ ...p, isTsumo: true }))}
          >
            <Text style={[styles.miniChipText, winCtx.isTsumo && styles.miniChipTextActive]}>
              {t.calculator.tsumo}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.miniChip, !winCtx.isTsumo && styles.miniChipActive]}
            onPress={() => setWinCtx((p) => ({ ...p, isTsumo: false }))}
          >
            <Text style={[styles.miniChipText, !winCtx.isTsumo && styles.miniChipTextActive]}>
              {t.calculator.ron}
            </Text>
          </TouchableOpacity>
          {(selectedRule === 'riichi' || selectedRule === 'taiwan') && (
            <TouchableOpacity
              style={[styles.miniChip, winCtx.isDealer && styles.miniChipActive]}
              onPress={() => setWinCtx((p) => ({ ...p, isDealer: !p.isDealer }))}
            >
              <Text style={[styles.miniChipText, winCtx.isDealer && styles.miniChipTextActive]}>
                {t.calculator.dealer}
              </Text>
            </TouchableOpacity>
          )}
          {selectedRule === 'riichi' && melds.every((m) => m.type === 'closed_kong') && (
            <TouchableOpacity
              style={[styles.miniChip, winCtx.isRiichi && styles.miniChipActive]}
              onPress={() => setWinCtx((p) => ({ ...p, isRiichi: !p.isRiichi }))}
            >
              <Text style={[styles.miniChipText, winCtx.isRiichi && styles.miniChipTextActive]}>
                {t.calculator.riichiFlag}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        {selectedRule === 'riichi' && (
          <View style={styles.optionRow}>
            <Text style={styles.optionLabel}>{t.calculator.doraLabel}</Text>
            <View style={styles.stepper}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() =>
                  setWinCtx((p) => ({ ...p, doraCount: Math.max(0, (p.doraCount ?? 0) - 1) }))
                }
              >
                <Text style={styles.stepBtnText}>-</Text>
              </TouchableOpacity>
              <Text style={styles.stepVal}>{winCtx.doraCount ?? 0}</Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() =>
                  setWinCtx((p) => ({ ...p, doraCount: Math.min(12, (p.doraCount ?? 0) + 1) }))
                }
              >
                <Text style={styles.stepBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* Calculation Results */}
      {analysis && (
        <View style={styles.resultPanel}>
          {analysis.notes.map((n, idx) => (
            <Text key={idx} style={styles.noteLine}>
              • {n}
            </Text>
          ))}

          {analysis.mode === 'tenpai' && analysis.tenpaiResult && (
            <>
              <Text
                style={[
                  styles.resultTitle,
                  { color: analysis.tenpaiResult.isTenpai ? THEME.success : THEME.warning },
                ]}
              >
                {analysis.tenpaiResult.isTenpai
                  ? `${t.calculator.resultTenpai} (${analysis.tenpaiResult.totalRemaining})`
                  : t.calculator.resultNotTenpai}
              </Text>
              {analysis.tenpaiResult.missingSuitViolated && (
                <Text style={styles.warnLine}>
                  {lang === 'zh'
                    ? '四川麻将必须缺一门，当前包含过多花色。'
                    : lang === 'zh-TW'
                      ? '四川麻將必須缺一門，目前包含過多花色。'
                      : 'Sichuan rules require lacking 1 suit.'}
                </Text>
              )}
              <View style={styles.waitRow}>
                {analysis.tenpaiResult.waits.map((w) => (
                  <View key={w.tile} style={styles.waitCol}>
                    <MahjongTile
                      tile={w.tile}
                      size="md"
                      highlight="green"
                      badge={`${t.common.remaining}${w.remaining}`}
                    />
                    <Text style={styles.waitMeta}>
                      {w.waitKinds.map((k) => t.practice.waitKinds[k]).join('/')}
                    </Text>
                  </View>
                ))}
              </View>

              {analysis.tenpaiResult.isTenpai && (
                <View style={styles.winScoreSection}>
                  <Text style={styles.winScoreHeading}>{t.calculator.winPointsTitle}</Text>
                  {analysis.tenpaiResult.waits.map((w) => {
                    const scored = scoreWinningHand({
                      closedHand,
                      winTile: w.tile,
                      decompositions: w.decompositions,
                      rule: selectedRule,
                      melds,
                      extra,
                      context: winCtx,
                    });
                    return (
                      <View key={`score-${w.tile}`} style={styles.scoreRowCard}>
                        <View style={styles.scoreRowTop}>
                          <MahjongTile tile={w.tile} size="xs" />
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.scorePointsText,
                                !scored.canWin && { color: THEME.danger },
                              ]}
                            >
                              {scored.pointsLabel[lang]}
                            </Text>
                            {scored.warning && (
                              <Text style={styles.scoreWarnText}>{scored.warning[lang]}</Text>
                            )}
                          </View>
                        </View>
                        {scored.items.length > 0 && (
                          <View style={styles.yakuChipWrap}>
                            {scored.items.map((y, yi) => (
                              <View key={yi} style={styles.yakuChip}>
                                <Text style={styles.yakuChipText}>
                                  {y.name[lang]}{' '}
                                  {y.unit === 'yakuman'
                                    ? ''
                                    : `+${y.value}${
                                        y.unit === 'tai'
                                          ? lang === 'en'
                                            ? ' Tai'
                                            : '台'
                                          : lang === 'en'
                                            ? ' Fan'
                                            : '番'
                                      }`}
                                </Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          )}

          {analysis.mode === 'discard' && analysis.discardSuggestions && (
            <>
              <Text style={[styles.resultTitle, { color: THEME.goldBright }]}>
                {t.calculator.resultDiscard}
              </Text>
              {analysis.discardSuggestions.slice(0, 6).map((s, idx) => {
                const discIdx = closedHand.indexOf(s.discard);
                const handAfterDiscard = [
                  ...closedHand.slice(0, discIdx),
                  ...closedHand.slice(discIdx + 1),
                ];
                let bestScoreLabel = '';
                let bestVal = -1;
                for (const w of s.waits) {
                  const sc = scoreWinningHand({
                    closedHand: handAfterDiscard,
                    winTile: w.tile,
                    decompositions: w.decompositions,
                    rule: selectedRule,
                    melds,
                    extra,
                    context: winCtx,
                  });
                  if (sc.canWin && sc.totalValue > bestVal) {
                    bestVal = sc.totalValue;
                    bestScoreLabel = sc.pointsLabel[lang];
                  }
                }
                return (
                  <View key={s.discard} style={styles.discardRow}>
                    <View style={styles.discardLeft}>
                      <Text style={styles.rankIndex}>#{idx + 1}</Text>
                      <MahjongTile tile={s.discard} size="sm" highlight="gold" />
                      <Text style={styles.discardLabel}>
                        {t.calculator.discardPrefix} {getTileLabel(s.discard, lang)}
                      </Text>
                    </View>
                    <View style={styles.discardRight}>
                      <Text style={styles.outsSummary}>
                        {t.calculator.waitsFor} {s.waitCount}{' '}
                        {lang === 'zh' ? '门' : lang === 'zh-TW' ? '門' : 'types'} ·{' '}
                        {s.totalRemaining} {t.common.tiles}
                      </Text>
                      {bestScoreLabel ? (
                        <Text style={styles.bestScoreHint}>
                          {t.calculator.bestScorePrefix}: {bestScoreLabel}
                        </Text>
                      ) : null}
                      <View style={styles.miniWaits}>
                        {s.waits.map((w) => (
                          <MahjongTile
                            key={w.tile}
                            tile={w.tile}
                            size="xs"
                            badge={`${w.remaining}`}
                          />
                        ))}
                      </View>
                    </View>
                  </View>
                );
              })}
            </>
          )}

          {analysis.mode === 'shanten' && analysis.shantenSuggestions && (
            <>
              <Text style={[styles.resultTitle, { color: THEME.warning }]}>
                {t.calculator.resultShanten} {analysis.currentShanten} {t.calculator.shantenSuffix}
              </Text>
              {analysis.shantenSuggestions.slice(0, 5).map((s, idx) => (
                <View key={s.discard} style={styles.discardRow}>
                  <View style={styles.discardLeft}>
                    <Text style={styles.rankIndex}>#{idx + 1}</Text>
                    <MahjongTile tile={s.discard} size="sm" />
                    <Text style={styles.discardLabel}>
                      {t.calculator.discardPrefix} {getTileLabel(s.discard, lang)}
                    </Text>
                  </View>
                  <View style={styles.discardRight}>
                    <Text style={styles.outsSummary}>
                      {t.calculator.ukeireLabel}: {s.totalUkeire} {t.common.tiles}
                    </Text>
                  </View>
                </View>
              ))}
            </>
          )}
        </View>
      )}

      {/* Tile Keyboard for Manual Entry & Correction */}
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>{t.calculator.tileKeyboard}</Text>
        <TilePickerGrid
          rule={selectedRule}
          lang={lang}
          countsMap={usedCountsMap}
          size="sm"
          onTilePress={addTileToHand}
        />
      </View>

      {/* Add Meld Modal */}
      <Modal visible={meldModalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>{t.calculator.addMeld}</Text>
              <TouchableOpacity onPress={() => setMeldModalOpen(false)}>
                <Text style={styles.clearLink}>{t.common.close}</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.meldTypeTabs}>
              {(['chi', 'pon', 'open_kong', 'closed_kong'] as MeldType[])
                .filter((mt) => ruleDef.allowChi || mt !== 'chi')
                .map((mt) => (
                  <TouchableOpacity
                    key={mt}
                    style={[styles.miniChip, pendingMeldType === mt && styles.miniChipActive]}
                    onPress={() => setPendingMeldType(mt)}
                  >
                    <Text
                      style={[
                        styles.miniChipText,
                        pendingMeldType === mt && styles.miniChipTextActive,
                      ]}
                    >
                      {t.calculator.meldTypes[mt]}
                    </Text>
                  </TouchableOpacity>
                ))}
            </View>
            <Text style={styles.helperText}>
              {pendingMeldType === 'chi'
                ? lang === 'zh'
                  ? '点击顺子第一张牌（如点 2万 自动添加 234万）'
                  : lang === 'zh-TW'
                    ? '點擊順子第一張牌（如點 2萬 自動新增 234萬）'
                    : 'Tap lowest tile of sequence (e.g. 2m -> 234m)'
                : lang === 'zh'
                  ? '点击要碰/杠的牌'
                  : lang === 'zh-TW'
                    ? '點擊要碰/槓的牌'
                    : 'Tap tile for Pon/Kong'}
            </Text>
            <ScrollView style={{ maxHeight: 340 }}>
              <TilePickerGrid
                rule={selectedRule}
                lang={lang}
                countsMap={usedCountsMap}
                size="sm"
                onTilePress={addMeldFromTile}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bgTable },
  content: { padding: 14, paddingBottom: 32, gap: 12 },
  title: { color: THEME.textPrimary, fontSize: 20, fontWeight: '800' },
  scanBtnRow: { flexDirection: 'row', gap: 8 },
  scanBtn: {
    flex: 1,
    backgroundColor: THEME.gold,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  scanBtnOutline: {
    flex: 1,
    backgroundColor: THEME.bgFelt,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.gold,
    gap: 2,
  },
  scanBtnIcon: { fontSize: 16 },
  scanBtnText: { color: THEME.bgDeep, fontSize: 12, fontWeight: '800' },
  scanBtnOutlineText: { color: THEME.goldBright, fontSize: 12, fontWeight: '800' },
  previewCard: {
    backgroundColor: THEME.bgDeep,
    borderRadius: 12,
    padding: 6,
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
  },
  previewImg: { width: '100%', height: 140, borderRadius: 8 },
  loadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.goldSoftBg,
    padding: 10,
    borderRadius: 10,
  },
  loadingText: { color: THEME.goldBright, fontSize: 13, fontWeight: '700' },
  noticeBanner: {
    backgroundColor: THEME.bgFeltElevated,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.goldMuted,
  },
  noticeText: { color: THEME.textSecondary, fontSize: 12 },
  panel: {
    backgroundColor: THEME.bgFelt,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
    gap: 8,
  },
  panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelTitle: { color: THEME.textPrimary, fontSize: 14, fontWeight: '800' },
  headerActions: { flexDirection: 'row', gap: 12 },
  clearLink: { color: THEME.goldBright, fontSize: 12, fontWeight: '700' },
  handWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  helperText: { color: THEME.textMuted, fontSize: 11 },
  emptyHint: { color: THEME.textMuted, fontSize: 12, paddingVertical: 8 },
  smallAddBtn: {
    backgroundColor: THEME.goldSoftBg,
    borderColor: THEME.gold,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  smallAddBtnText: { color: THEME.goldBright, fontSize: 12, fontWeight: '700' },
  meldsList: { gap: 8 },
  meldChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.bgDeep,
    padding: 8,
    borderRadius: 10,
    gap: 8,
  },
  meldTypeBadge: {
    color: THEME.goldBright,
    fontSize: 11,
    fontWeight: '800',
    minWidth: 32,
  },
  meldTilesRow: { flexDirection: 'row', gap: 3, flex: 1 },
  removeX: { color: THEME.danger, fontSize: 14, fontWeight: '800', paddingHorizontal: 4 },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  optionLabel: { color: THEME.textSecondary, fontSize: 12, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: THEME.bgDeep,
    borderWidth: 1,
    borderColor: THEME.goldMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { color: THEME.goldBright, fontSize: 16, fontWeight: '800' },
  stepVal: { color: THEME.textPrimary, fontSize: 14, fontWeight: '800', minWidth: 18, textAlign: 'center' },
  windChips: { flexDirection: 'row', gap: 6 },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.bgDeep,
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
  },
  miniChipActive: { backgroundColor: THEME.goldSoftBg, borderColor: THEME.gold },
  miniChipText: { color: THEME.textSecondary, fontSize: 12, fontWeight: '700' },
  miniChipTextActive: { color: THEME.goldBright },
  resultPanel: {
    backgroundColor: THEME.bgDeep,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    borderColor: THEME.gold,
    gap: 10,
  },
  noteLine: { color: THEME.textSecondary, fontSize: 12 },
  warnLine: { color: THEME.danger, fontSize: 12, fontWeight: '700' },
  resultTitle: { fontSize: 15, fontWeight: '900' },
  waitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  waitCol: { alignItems: 'center', gap: 5 },
  waitMeta: { color: THEME.textSecondary, fontSize: 10 },
  discardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.bgFelt,
    padding: 8,
    borderRadius: 10,
    gap: 8,
  },
  discardLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rankIndex: { color: THEME.gold, fontSize: 12, fontWeight: '900', width: 22 },
  discardLabel: { color: THEME.textPrimary, fontSize: 12, fontWeight: '700' },
  discardRight: { flex: 1, alignItems: 'flex-end', gap: 4 },
  outsSummary: { color: THEME.success, fontSize: 11, fontWeight: '700' },
  miniWaits: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'flex-end' },
  winToggleWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  winScoreSection: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.borderSubtle,
    gap: 8,
  },
  winScoreHeading: { color: THEME.goldBright, fontSize: 13, fontWeight: '800' },
  scoreRowCard: {
    backgroundColor: THEME.bgFelt,
    borderRadius: 10,
    padding: 9,
    gap: 6,
    borderWidth: 1,
    borderColor: THEME.borderSubtle,
  },
  scoreRowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  scorePointsText: { color: THEME.textPrimary, fontSize: 13, fontWeight: '800' },
  scoreWarnText: { color: THEME.warning, fontSize: 11, marginTop: 2 },
  yakuChipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  yakuChip: {
    backgroundColor: THEME.bgDeep,
    borderColor: THEME.goldMuted,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  yakuChipText: { color: THEME.goldBright, fontSize: 11, fontWeight: '700' },
  bestScoreHint: { color: THEME.goldBright, fontSize: 11, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: THEME.bgModal,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderColor: THEME.gold,
  },
  meldTypeTabs: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});
