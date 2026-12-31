import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { getTileNumber, getTileSuit } from '../engine/tiles';
import { TileCode } from '../engine/types';
import { THEME } from '../theme/theme';

interface MahjongTileProps {
  tile: TileCode;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  selected?: boolean;
  highlight?: 'gold' | 'green' | 'red';
  badge?: string;
  disabled?: boolean;
  onPress?: () => void;
}

const SIZE_MAP = {
  xs: { w: 28, h: 38, lip: 3, hint: 7 },
  sm: { w: 36, h: 50, lip: 4, hint: 8 },
  md: { w: 42, h: 58, lip: 5, hint: 9 },
  lg: { w: 42, h: 60, lip: 5, hint: 9 },
};

const ZH_NUMS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

const HONOR_META: Record<string, { char: string; color: string }> = {
  '1z': { char: '東', color: '#111827' },
  '2z': { char: '南', color: '#111827' },
  '3z': { char: '西', color: '#111827' },
  '4z': { char: '北', color: '#111827' },
  '5z': { char: '白', color: '#1D4ED8' },
  '6z': { char: '發', color: '#15803D' },
  '7z': { char: '中', color: '#B91C1C' },
};

const C_BLUE = '#1D4ED8';
const C_GREEN = '#15803D';
const C_RED = '#B91C1C';
const C_INK = '#111827';

function SvgPinPip({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  return (
    <G>
      <Circle cx={cx} cy={cy} r={r} fill={color} />
      <Circle cx={cx} cy={cy} r={r * 0.68} fill="#FCF8EE" />
      <Circle cx={cx} cy={cy} r={r * 0.48} fill={color} />
      <Circle cx={cx} cy={cy} r={r * 0.19} fill="#FCF8EE" />
    </G>
  );
}

function SvgPinzu({ num }: { num: number }) {
  if (num === 1) {
    // Classic 1-Pin flower medallion
    const petals = Array.from({ length: 8 }, (_, i) => i * 45);
    return (
      <G>
        <Circle cx={50} cy={70} r={34} fill={C_GREEN} />
        <Circle cx={50} cy={70} r={29} fill="#FCF8EE" />
        {petals.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const px = 50 + Math.cos(rad) * 20;
          const py = 70 + Math.sin(rad) * 20;
          return <Circle key={deg} cx={px} cy={py} r={5.5} fill={C_RED} />;
        })}
        <Circle cx={50} cy={70} r={14} fill={C_BLUE} />
        <Circle cx={50} cy={70} r={8} fill="#FCF8EE" />
        <Circle cx={50} cy={70} r={4} fill={C_RED} />
      </G>
    );
  }

  const layouts: Record<number, Array<[number, number, string, number]>> = {
    2: [
      [50, 44, C_GREEN, 17],
      [50, 96, C_BLUE, 17],
    ],
    3: [
      [28, 36, C_BLUE, 13.5],
      [50, 70, C_RED, 13.5],
      [72, 104, C_GREEN, 13.5],
    ],
    4: [
      [31, 44, C_BLUE, 15],
      [69, 44, C_GREEN, 15],
      [31, 96, C_GREEN, 15],
      [69, 96, C_BLUE, 15],
    ],
    5: [
      [28, 37, C_BLUE, 12.5],
      [72, 37, C_GREEN, 12.5],
      [50, 70, C_RED, 12.5],
      [28, 103, C_GREEN, 12.5],
      [72, 103, C_BLUE, 12.5],
    ],
    6: [
      [32, 34, C_GREEN, 12],
      [68, 34, C_GREEN, 12],
      [32, 74, C_RED, 12],
      [68, 74, C_RED, 12],
      [32, 106, C_RED, 12],
      [68, 106, C_RED, 12],
    ],
    7: [
      [25, 31, C_GREEN, 10.5],
      [50, 38, C_GREEN, 10.5],
      [75, 45, C_GREEN, 10.5],
      [32, 76, C_RED, 11.5],
      [68, 76, C_RED, 11.5],
      [32, 107, C_RED, 11.5],
      [68, 107, C_RED, 11.5],
    ],
    8: [
      [32, 28, C_BLUE, 11],
      [68, 28, C_BLUE, 11],
      [32, 56, C_BLUE, 11],
      [68, 56, C_BLUE, 11],
      [32, 84, C_BLUE, 11],
      [68, 84, C_BLUE, 11],
      [32, 112, C_BLUE, 11],
      [68, 112, C_BLUE, 11],
    ],
    9: [
      [24, 33, C_GREEN, 11],
      [50, 33, C_GREEN, 11],
      [76, 33, C_GREEN, 11],
      [24, 70, C_RED, 11],
      [50, 70, C_RED, 11],
      [76, 70, C_RED, 11],
      [24, 107, C_BLUE, 11],
      [50, 107, C_BLUE, 11],
      [76, 107, C_BLUE, 11],
    ],
  };

  return (
    <G>
      {(layouts[num] ?? []).map(([cx, cy, color, r], idx) => (
        <SvgPinPip key={idx} cx={cx} cy={cy} r={r} color={color} />
      ))}
    </G>
  );
}

function SvgBambooStick({
  x,
  y,
  w,
  h,
  color = C_GREEN,
  rotate = 0,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  color?: string;
  rotate?: number;
}) {
  const cx = x + w / 2;
  const cy = y + h / 2;

  if (!rotate) {
    return (
      <G>
        <Rect x={x} y={y} width={w} height={h} rx={w / 2} fill={color} />
        <Rect x={x - 1.5} y={y + 2} width={w + 3} height={3.5} rx={1.5} fill={color} />
        <Rect x={x - 1.5} y={cy - 1.8} width={w + 3} height={3.6} rx={1.5} fill={color} />
        <Rect x={x - 1.5} y={y + h - 5.5} width={w + 3} height={3.5} rx={1.5} fill={color} />
        <Line x1={cx} y1={y + 5} x2={cx} y2={cy - 3} stroke="#FCF8EE" strokeWidth={w * 0.24} strokeLinecap="round" />
        <Line x1={cx} y1={cy + 3} x2={cx} y2={y + h - 5} stroke="#FCF8EE" strokeWidth={w * 0.24} strokeLinecap="round" />
      </G>
    );
  }

  // Pure pre-rotated coordinates (no SVG transform attribute) for 100% consistent iOS Fabric rendering
  const rad = (rotate * Math.PI) / 180;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);
  const rot = (dx: number, dy: number): [number, number] => [
    cx + dx * cos - dy * sin,
    cy + dx * sin + dy * cos,
  ];
  const halfLen = h / 2 - w / 2;
  const [sx1, sy1] = rot(0, -halfLen);
  const [sx2, sy2] = rot(0, halfLen);
  const [m1x, m1y] = rot(0, -3);
  const [m2x, m2y] = rot(0, 3);
  const [t1x, t1y] = rot(0, -(halfLen - 2));
  const [b1x, b1y] = rot(0, halfLen - 2);
  const nodeOffsets = [-(halfLen - 1), 0, halfLen - 1];

  return (
    <G>
      <Line x1={sx1} y1={sy1} x2={sx2} y2={sy2} stroke={color} strokeWidth={w} strokeLinecap="round" />
      {nodeOffsets.map((ny) => {
        const [nx1, ny1] = rot(-w * 0.65, ny);
        const [nx2, ny2] = rot(w * 0.65, ny);
        return (
          <Line
            key={ny}
            x1={nx1}
            y1={ny1}
            x2={nx2}
            y2={ny2}
            stroke={color}
            strokeWidth={3.4}
            strokeLinecap="round"
          />
        );
      })}
      <Line x1={t1x} y1={t1y} x2={m1x} y2={m1y} stroke="#FCF8EE" strokeWidth={w * 0.24} strokeLinecap="round" />
      <Line x1={m2x} y1={m2y} x2={b1x} y2={b1y} stroke="#FCF8EE" strokeWidth={w * 0.24} strokeLinecap="round" />
    </G>
  );
}

function SvgSouzu({ num }: { num: number }) {
  if (num === 1) {
    // Classic 1-Sou stylized bird
    return (
      <G>
        {/* Tail & body */}
        <Path
          d="M52 30 C64 30, 72 40, 66 52 C61 61, 74 72, 74 88 C74 103, 62 114, 46 114 C34 114, 24 105, 28 92 C32 82, 42 78, 42 66 C42 54, 34 46, 39 36 C42 31, 47 30, 52 30 Z"
          fill={C_GREEN}
        />
        {/* Wing accent */}
        <Path d="M48 64 C62 66, 67 82, 57 95 C49 95, 43 85, 45 72 Z" fill={C_RED} />
        {/* Beak & crest */}
        <Path d="M38 38 L25 42 L37 46 Z" fill={C_RED} />
        <Circle cx={47} cy={40} r={3.5} fill="#FCF8EE" />
        <Circle cx={47} cy={40} r={1.8} fill={C_INK} />
        {/* Feet */}
        <Line x1={43} y1={112} x2={40} y2={122} stroke={C_RED} strokeWidth={3.5} strokeLinecap="round" />
        <Line x1={55} y1={112} x2={58} y2={122} stroke={C_RED} strokeWidth={3.5} strokeLinecap="round" />
      </G>
    );
  }

  if (num === 2) {
    return (
      <G>
        <SvgBambooStick x={45} y={24} w={10} h={40} />
        <SvgBambooStick x={45} y={74} w={10} h={40} />
      </G>
    );
  }
  if (num === 3) {
    return (
      <G>
        <SvgBambooStick x={45} y={24} w={10} h={40} />
        <SvgBambooStick x={27} y={74} w={10} h={40} />
        <SvgBambooStick x={63} y={74} w={10} h={40} />
      </G>
    );
  }
  if (num === 4) {
    return (
      <G>
        <SvgBambooStick x={28} y={24} w={10} h={40} />
        <SvgBambooStick x={62} y={24} w={10} h={40} />
        <SvgBambooStick x={28} y={74} w={10} h={40} />
        <SvgBambooStick x={62} y={74} w={10} h={40} />
      </G>
    );
  }
  if (num === 5) {
    return (
      <G>
        <SvgBambooStick x={20} y={24} w={9.5} h={40} />
        <SvgBambooStick x={70} y={24} w={9.5} h={40} />
        <SvgBambooStick x={45} y={49} w={9.5} h={40} color={C_RED} />
        <SvgBambooStick x={20} y={74} w={9.5} h={40} />
        <SvgBambooStick x={70} y={74} w={9.5} h={40} />
      </G>
    );
  }
  if (num === 6) {
    return (
      <G>
        {[22, 45.5, 69].map((x) => (
          <React.Fragment key={x}>
            <SvgBambooStick x={x} y={24} w={9} h={40} />
            <SvgBambooStick x={x} y={74} w={9} h={40} />
          </React.Fragment>
        ))}
      </G>
    );
  }
  if (num === 7) {
    return (
      <G>
        <SvgBambooStick x={45.5} y={18} w={9} h={31} color={C_RED} />
        {[22, 45.5, 69].map((x) => (
          <React.Fragment key={x}>
            <SvgBambooStick x={x} y={54} w={9} h={30} />
            <SvgBambooStick x={x} y={90} w={9} h={30} />
          </React.Fragment>
        ))}
      </G>
    );
  }
  if (num === 8) {
    return (
      <G>
        {/* Top M */}
        <SvgBambooStick x={16} y={22} w={8.5} h={41} />
        <SvgBambooStick x={31.25} y={21} w={8.5} h={40} rotate={-35} />
        <SvgBambooStick x={60.25} y={21} w={8.5} h={40} rotate={35} />
        <SvgBambooStick x={75.5} y={22} w={8.5} h={41} />
        {/* Bottom W */}
        <SvgBambooStick x={16} y={73} w={8.5} h={41} />
        <SvgBambooStick x={31.25} y={75} w={8.5} h={40} rotate={35} />
        <SvgBambooStick x={60.25} y={75} w={8.5} h={40} rotate={-35} />
        <SvgBambooStick x={75.5} y={73} w={8.5} h={41} />
      </G>
    );
  }
  // 9s
  return (
    <G>
      {[22, 45.5, 69].map((x, idx) => {
        const col = idx === 1 ? C_RED : C_GREEN;
        return (
          <React.Fragment key={x}>
            <SvgBambooStick x={x} y={18} w={9} h={30} color={col} />
            <SvgBambooStick x={x} y={54} w={9} h={30} color={col} />
            <SvgBambooStick x={x} y={90} w={9} h={30} color={col} />
          </React.Fragment>
        );
      })}
    </G>
  );
}

function SvgTileFace({ tile }: { tile: TileCode }) {
  const suit = getTileSuit(tile);
  const num = getTileNumber(tile);

  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 136">
      {/* Inner subtle bevel frame */}
      <Rect
        x={4}
        y={4}
        width={92}
        height={128}
        rx={10}
        fill="#FCF8EE"
        stroke="#EAE1CC"
        strokeWidth={1.5}
      />

      {suit === 'm' && (
        <G>
          <SvgText
            x={50}
            y={60}
            textAnchor="middle"
            fontSize={44}
            fontWeight="900"
            fill={C_INK}
          >
            {ZH_NUMS[num]}
          </SvgText>
          <SvgText
            x={50}
            y={112}
            textAnchor="middle"
            fontSize={44}
            fontWeight="900"
            fill={C_RED}
          >
            萬
          </SvgText>
        </G>
      )}

      {suit === 'p' && <SvgPinzu num={num} />}

      {suit === 's' && <SvgSouzu num={num} />}

      {suit === 'z' && tile === '5z' && (
        <G>
          <Rect
            x={24}
            y={26}
            width={52}
            height={86}
            rx={6}
            fill="none"
            stroke={C_BLUE}
            strokeWidth={5.5}
          />
          <Rect
            x={33}
            y={35}
            width={34}
            height={68}
            rx={3}
            fill="none"
            stroke={C_BLUE}
            strokeWidth={2.5}
          />
        </G>
      )}

      {suit === 'z' && tile !== '5z' && (
        <SvgText
          x={50}
          y={88}
          textAnchor="middle"
          fontSize={58}
          fontWeight="900"
          fill={HONOR_META[tile].color}
        >
          {HONOR_META[tile].char}
        </SvgText>
      )}
    </Svg>
  );
}

export function MahjongTile({
  tile,
  size = 'md',
  selected = false,
  highlight,
  badge,
  disabled = false,
  onPress,
}: MahjongTileProps) {
  const dim = SIZE_MAP[size];

  const borderColor =
    highlight === 'green'
      ? THEME.success
      : highlight === 'red'
        ? THEME.danger
        : selected || highlight === 'gold'
          ? THEME.goldBright
          : THEME.ivoryBorder;

  const borderWidth = selected || highlight ? 2.2 : 1;

  const content = (
    <View
      style={[
        styles.tileOuter,
        {
          width: dim.w,
          height: dim.h,
          borderBottomWidth: dim.lip,
          borderColor,
          borderWidth,
          opacity: disabled ? 0.42 : 1,
          transform: [{ translateY: selected ? -5 : 0 }],
        },
      ]}
    >
      <SvgTileFace tile={tile} />

      <Text style={[styles.cornerHint, { fontSize: dim.hint }]}>{tile}</Text>

      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </View>
  );

  if (onPress && !disabled) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.75}>
        {content}
      </TouchableOpacity>
    );
  }
  return content;
}

const styles = StyleSheet.create({
  tileOuter: {
    backgroundColor: '#FCF8EE',
    borderRadius: 7,
    borderBottomColor: THEME.tileLip,
    overflow: 'visible',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
    elevation: 4,
  },
  cornerHint: {
    position: 'absolute',
    top: 2,
    left: 4,
    color: '#64748B',
    fontWeight: '800',
    opacity: 0.75,
  },
  badge: {
    position: 'absolute',
    bottom: -6,
    right: -4,
    backgroundColor: THEME.bgDeep,
    borderWidth: 1,
    borderColor: THEME.gold,
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  badgeText: {
    color: THEME.goldBright,
    fontSize: 9,
    fontWeight: '800',
  },
});
