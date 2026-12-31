import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutRectangle,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { TileCode } from '../engine/types';
import { THEME } from '../theme/theme';
import { MahjongTile } from './MahjongTile';

export type HandLayoutMode = 'wrap' | 'single';

interface MovableHandBoardProps {
  tiles: TileCode[];
  onReorder: (nextTiles: TileCode[]) => void;
  onSortReset: () => void;
  onDragActiveChange?: (dragging: boolean) => void;
  metaLabel: string;
  layoutMode: HandLayoutMode;
  onToggleLayout: () => void;
  labels: {
    singleRow: string;
    twoRows: string;
    sortHand: string;
    moveHint: string;
    moveLeft: string;
    moveRight: string;
  };
}

export function MovableHandBoard({
  tiles,
  onReorder,
  onSortReset,
  onDragActiveChange,
  metaLabel,
  layoutMode,
  onToggleLayout,
  labels,
}: MovableHandBoardProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const tilesRef = useRef(tiles);
  tilesRef.current = tiles;

  const draggingIdxRef = useRef<number | null>(null);
  const layoutsRef = useRef<Record<number, LayoutRectangle>>({});
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSelectedIdx(null);
    setDraggingIdx(null);
    draggingIdxRef.current = null;
  }, [tiles.length, layoutMode]);

  const stopDragging = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (draggingIdxRef.current !== null) {
      draggingIdxRef.current = null;
      setDraggingIdx(null);
      setDragOffset({ x: 0, y: 0 });
      onDragActiveChange?.(false);
    }
  };

  const handleTileTap = (idx: number) => {
    if (selectedIdx === null) {
      setSelectedIdx(idx);
      return;
    }
    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }
    const next = [...tiles];
    const [moved] = next.splice(selectedIdx, 1);
    next.splice(idx, 0, moved);
    onReorder(next);
    setSelectedIdx(null);
  };

  const nudgeSelected = (delta: -1 | 1) => {
    if (selectedIdx === null) return;
    const target = selectedIdx + delta;
    if (target < 0 || target >= tiles.length) return;
    const next = [...tiles];
    const temp = next[selectedIdx];
    next[selectedIdx] = next[target];
    next[target] = temp;
    onReorder(next);
    setSelectedIdx(target);
  };

  const findTargetIndex = (fromIdx: number, dx: number, dy: number): number | null => {
    const origin = layoutsRef.current[fromIdx];
    if (!origin) return null;
    const cx = origin.x + origin.width / 2 + dx;
    const cy = origin.y + origin.height / 2 + dy;

    for (let i = 0; i < tilesRef.current.length; i++) {
      if (i === fromIdx) continue;
      const box = layoutsRef.current[i];
      if (!box) continue;
      if (cx >= box.x && cx <= box.x + box.width && cy >= box.y && cy <= box.y + box.height) {
        return i;
      }
    }
    return null;
  };

  const createTilePanResponder = (idx: number) =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_evt, gesture) => {
        // In wrap mode, start drag quickly on deliberate movement; in single-row mode, rely on long-press or tap
        if (layoutMode === 'wrap') {
          return Math.abs(gesture.dx) > 10 || Math.abs(gesture.dy) > 10;
        }
        return draggingIdxRef.current === idx;
      },
      onPanResponderGrant: () => {
        if (layoutMode === 'wrap') {
          draggingIdxRef.current = idx;
          setDraggingIdx(idx);
          setSelectedIdx(null);
          onDragActiveChange?.(true);
        }
      },
      onPanResponderMove: (_evt, gesture) => {
        const activeIdx = draggingIdxRef.current;
        if (activeIdx === null) return;
        setDragOffset({ x: gesture.dx, y: gesture.dy });

        const targetIdx = findTargetIndex(activeIdx, gesture.dx, gesture.dy);
        if (targetIdx !== null && targetIdx !== activeIdx) {
          const cur = [...tilesRef.current];
          const [item] = cur.splice(activeIdx, 1);
          cur.splice(targetIdx, 0, item);
          draggingIdxRef.current = targetIdx;
          setDraggingIdx(targetIdx);
          setDragOffset({ x: 0, y: 0 });
          onReorder(cur);
        }
      },
      onPanResponderRelease: () => {
        stopDragging();
      },
      onPanResponderTerminate: () => {
        stopDragging();
      },
    });

  const renderTileItem = (tile: TileCode, idx: number) => {
    const isDragging = draggingIdx === idx;
    const isSelected = selectedIdx === idx;
    const pan = createTilePanResponder(idx);

    return (
      <View
        key={`${tile}-${idx}`}
        onLayout={(e) => {
          layoutsRef.current[idx] = e.nativeEvent.layout;
        }}
        style={[
          isDragging && {
            zIndex: 30,
            transform: [{ translateX: dragOffset.x }, { translateY: dragOffset.y }, { scale: 1.08 }],
          },
        ]}
        {...pan.panHandlers}
      >
        <MahjongTile
          tile={tile}
          size="lg"
          selected={isSelected || isDragging}
          highlight={isSelected || isDragging ? 'gold' : undefined}
          onPress={() => handleTileTap(idx)}
        />
      </View>
    );
  };

  return (
    <View style={styles.handBoard}>
      {/* Top Toolbar: Meta + Layout Switch + Sort Reset */}
      <View style={styles.toolbar}>
        <Text style={styles.boardMeta}>{metaLabel}</Text>
        <View style={styles.toolbarBtns}>
          <TouchableOpacity style={styles.toolBtn} onPress={onToggleLayout}>
            <Text style={styles.toolBtnText}>
              {layoutMode === 'wrap' ? `⇄ ${labels.singleRow}` : `▦ ${labels.twoRows}`}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.toolBtn}
            onPress={() => {
              setSelectedIdx(null);
              onSortReset();
            }}
          >
            <Text style={styles.toolBtnText}>↺ {labels.sortHand}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tiles Area */}
      {layoutMode === 'wrap' ? (
        <View style={styles.handRowWrap}>{tiles.map((t, i) => renderTileItem(t, i))}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.handRowSingle}
        >
          {tiles.map((t, i) => renderTileItem(t, i))}
        </ScrollView>
      )}

      {/* Bottom Reorder Helper / Quick Nudge */}
      <View style={styles.footerRow}>
        {selectedIdx !== null ? (
          <View style={styles.nudgeBar}>
            <TouchableOpacity
              style={[styles.nudgeBtn, selectedIdx === 0 && styles.nudgeDisabled]}
              onPress={() => nudgeSelected(-1)}
              disabled={selectedIdx === 0}
            >
              <Text style={styles.nudgeText}>← {labels.moveLeft}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.nudgeBtn, selectedIdx === tiles.length - 1 && styles.nudgeDisabled]}
              onPress={() => nudgeSelected(1)}
              disabled={selectedIdx === tiles.length - 1}
            >
              <Text style={styles.nudgeText}>{labels.moveRight} →</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <Text style={styles.hintText}>{labels.moveHint}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  handBoard: {
    backgroundColor: THEME.bgFelt,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.goldMuted,
    gap: 10,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  boardMeta: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  toolbarBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  toolBtn: {
    backgroundColor: THEME.bgDeep,
    borderWidth: 1,
    borderColor: THEME.goldMuted,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  toolBtnText: {
    color: THEME.goldBright,
    fontSize: 11,
    fontWeight: '700',
  },
  handRowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    justifyContent: 'center',
    paddingVertical: 4,
  },
  handRowSingle: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  footerRow: {
    minHeight: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hintText: {
    color: THEME.textMuted,
    fontSize: 11,
  },
  nudgeBar: {
    flexDirection: 'row',
    gap: 12,
  },
  nudgeBtn: {
    backgroundColor: THEME.goldSoftBg,
    borderWidth: 1,
    borderColor: THEME.gold,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  nudgeDisabled: {
    opacity: 0.35,
  },
  nudgeText: {
    color: THEME.goldBright,
    fontSize: 12,
    fontWeight: '800',
  },
});
