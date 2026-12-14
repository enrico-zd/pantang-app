import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';

import { colors } from '@/constants/theme';
import { plantInfo, stageFor } from '@/lib/engine';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedPolygon = Animated.createAnimatedComponent(Polygon);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface GardenProps {
  plantType: string;
  growth: number;
  health: number; // 0..5
  energyToday: number | null; // null = belum check-in
  light: number; // 0..1, rata-rata energi 7 hari
  abMix: number;
  harvestCount: number;
  /** Ubah nilainya untuk memutar animasi check-in (air mengalir + cahaya). */
  playKey?: number;
}

// --- geometri ---------------------------------------------------------------
const W = 360;
const H = 400;
const PLANT_X = 180;
const PLANT_Y = 236; // dasar tanaman (atas netpot)
const TANK_TOP = 326;
const TANK_INNER_H = 58;
const TANK_BOTTOM = 384;

const LEAF_COLORS = ['#B89A5B', '#BFA14E', '#B8B447', '#93B046', '#6FA84A', '#4E9E4C'];
const LEAF_COLORS_DARK = ['#9C8049', '#A38740', '#9C983A', '#7A9539', '#5B8E3C', '#3F853E'];

function rotate(along: number, side: number, angleDeg: number): [number, number] {
  const a = (angleDeg * Math.PI) / 180;
  return [along * Math.cos(a) - side * Math.sin(a), along * Math.sin(a) + side * Math.cos(a)];
}

/** Path daun absolut, dari titik (x, y) ke arah angleDeg (0 = kanan, -90 = atas). */
function leafPath(x: number, y: number, angleDeg: number, len: number): { body: string; vein: string } {
  const p = (along: number, side: number) => {
    const [dx, dy] = rotate(along, side, angleDeg);
    return `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`;
  };
  const w = len * 0.42;
  const body = `M${p(0, 0)} C${p(len * 0.25, -w)} ${p(len * 0.75, -w)} ${p(len, 0)} C${p(len * 0.75, w)} ${p(len * 0.25, w)} ${p(0, 0)} Z`;
  const vein = `M${p(0, 0)} L${p(len * 0.85, 0)}`;
  return { body, vein };
}

interface LeafSpec {
  x: number;
  y: number;
  angle: number;
  len: number;
}

function stageLayout(stageKey: string): { stem: number; leaves: LeafSpec[]; flowers: number; fruits: number; cube: boolean } {
  const rosette = (n: number, len: number, spread = 160): LeafSpec[] =>
    Array.from({ length: n }, (_, i) => ({
      x: PLANT_X + (i - (n - 1) / 2) * 2,
      y: PLANT_Y - 6,
      angle: -90 - spread / 2 + (spread / (n - 1)) * i,
      len: len * (i % 2 === 0 ? 1 : 0.88),
    }));

  switch (stageKey) {
    case 'semai':
      return {
        stem: 12,
        cube: true,
        flowers: 0,
        fruits: 0,
        leaves: [
          { x: PLANT_X, y: PLANT_Y - 26, angle: -150, len: 8 },
          { x: PLANT_X, y: PLANT_Y - 26, angle: -30, len: 8 },
        ],
      };
    case 'tunas':
      return {
        stem: 20,
        cube: false,
        flowers: 0,
        fruits: 0,
        leaves: [
          { x: PLANT_X, y: PLANT_Y - 20, angle: -155, len: 18 },
          { x: PLANT_X, y: PLANT_Y - 20, angle: -25, len: 18 },
        ],
      };
    case 'pindah':
      return {
        stem: 30,
        cube: false,
        flowers: 0,
        fruits: 0,
        leaves: [
          { x: PLANT_X, y: PLANT_Y - 14, angle: -165, len: 26 },
          { x: PLANT_X, y: PLANT_Y - 24, angle: -125, len: 28 },
          { x: PLANT_X, y: PLANT_Y - 24, angle: -55, len: 28 },
          { x: PLANT_X, y: PLANT_Y - 14, angle: -15, len: 26 },
        ],
      };
    case 'lebat':
    case 'besar':
      return { stem: 0, cube: false, flowers: 0, fruits: 0, leaves: rosette(6, 46) };
    case 'bunga':
      return { stem: 0, cube: false, flowers: 3, fruits: 0, leaves: rosette(6, 46) };
    case 'buah':
      return { stem: 0, cube: false, flowers: 1, fruits: 3, leaves: rosette(6, 48) };
    case 'panen':
    default:
      return { stem: 0, cube: false, flowers: 0, fruits: 5, leaves: rosette(8, 54, 170) };
  }
}

/** Daun yang gugur duluan adalah yang paling luar (paling jauh dari arah atas). */
function visibleLeafIndexes(leaves: LeafSpec[], health: number): Set<number> {
  const total = leaves.length;
  const keep = health >= 5 ? total : Math.round((total * Math.max(0, health)) / 5);
  const order = leaves
    .map((l, i) => ({ i, d: Math.abs(l.angle + 90) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, keep)
    .map((o) => o.i);
  return new Set(order);
}

function MiniPlant({ x }: { x: number }) {
  const leaves = Array.from({ length: 5 }, (_, i) => leafPath(x, PLANT_Y - 4, -90 - 70 + 35 * i, 18));
  return (
    <G>
      {leaves.map((l, i) => (
        <G key={i}>
          <Path d={l.body} fill={i % 2 ? LEAF_COLORS_DARK[5] : LEAF_COLORS[5]} />
          <Path d={l.vein} stroke="#2F6B32" strokeWidth={0.8} opacity={0.5} />
        </G>
      ))}
    </G>
  );
}

function Netpot({ x }: { x: number }) {
  return <Path d={`M${x - 16} 236 H${x + 16} L${x + 11} 260 H${x - 11} Z`} fill="#2F3A33" opacity={0.88} />;
}

export function Garden({ plantType, growth, health, energyToday, light, abMix, harvestCount, playKey = 0 }: GardenProps) {
  const kind = plantInfo(plantType).kind;
  const stage = stageFor(plantType, growth).current;
  const layout = stageLayout(stage.key);
  const visible = visibleLeafIndexes(layout.leaves, health);
  const fallen = Math.min(6, layout.leaves.length - visible.size);
  const murky = health <= 3;
  const waterColor = murky ? '#8DAE9C' : colors.water;
  const baseGlow = 0.08 + 0.26 * Math.max(0, Math.min(1, light));

  // --- animasi ----------------------------------------------------------------
  const level = useSharedValue(energyToday === null ? 0.2 : 0.25 + 0.7 * energyToday);
  const flow = useSharedValue(0);
  const flowOpacity = useSharedValue(0);
  const pulse = useSharedValue(0);
  const particle = useSharedValue(0);

  useEffect(() => {
    level.value = withTiming(energyToday === null ? 0.2 : 0.25 + 0.7 * energyToday, { duration: 600 });
  }, [energyToday, level]);

  useEffect(() => {
    if (!playKey) return;
    const target = energyToday === null ? 0.2 : 0.25 + 0.7 * energyToday;
    level.value = withSequence(withTiming(0.12, { duration: 1 }), withTiming(target, { duration: 900 }));
    flowOpacity.value = withSequence(
      withDelay(500, withTiming(1, { duration: 200 })),
      withDelay(1600, withTiming(0, { duration: 400 })),
    );
    flow.value = 0;
    flow.value = withDelay(500, withRepeat(withTiming(1, { duration: 600, easing: Easing.linear }), 3, false));
    pulse.value = withSequence(
      withDelay(1700, withTiming(1, { duration: 350 })),
      withTiming(0, { duration: 900 }),
    );
    particle.value = 0;
    particle.value = withDelay(1500, withTiming(1, { duration: 1300, easing: Easing.out(Easing.quad) }));
    if (Platform.OS !== 'web') {
      const t = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 1800);
      return () => clearTimeout(t);
    }
  }, [playKey, energyToday, level, flow, flowOpacity, pulse, particle]);

  const tankProps = useAnimatedProps(() => ({
    y: TANK_BOTTOM - level.value * TANK_INNER_H,
    height: level.value * TANK_INNER_H,
  }));
  const flowProps = useAnimatedProps(() => ({
    strokeDashoffset: -flow.value * 72,
    opacity: flowOpacity.value,
  }));
  const glowProps = useAnimatedProps(() => ({ opacity: baseGlow + pulse.value * 0.35 }));
  const tubeProps = useAnimatedProps(() => ({ opacity: 0.45 + 0.55 * Math.min(1, light + pulse.value) }));
  const p1 = useAnimatedProps(() => ({
    cy: 300 - particle.value * 110,
    opacity: particle.value > 0 && particle.value < 1 ? Math.sin(particle.value * Math.PI) : 0,
  }));
  const p2 = useAnimatedProps(() => ({
    cy: 306 - particle.value * 96,
    opacity: particle.value > 0 && particle.value < 1 ? Math.sin(particle.value * Math.PI) * 0.8 : 0,
  }));
  const p3 = useAnimatedProps(() => ({
    cy: 296 - particle.value * 120,
    opacity: particle.value > 0 && particle.value < 1 ? Math.sin(particle.value * Math.PI) * 0.7 : 0,
  }));

  const rootCount = 3 + Math.min(harvestCount, 4);
  const stemTop = PLANT_Y - (layout.cube ? 26 : layout.stem);
  const fruitColor = '#D8403A';
  const label = `Kebun hidroponik: ${plantInfo(plantType).label}, tahap ${stage.label}, kesehatan daun ${health} dari 5`;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: '100%', aspectRatio: W / H }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        <Rect x={0} y={0} width={W} height={H} rx={20} fill="#F8FBF5" />

        {/* grow light */}
        <Line x1={96} y1={0} x2={96} y2={24} stroke="#9AA69C" strokeWidth={2} />
        <Line x1={264} y1={0} x2={264} y2={24} stroke="#9AA69C" strokeWidth={2} />
        <AnimatedPolygon points="80,38 280,38 334,236 26,236" fill="#FFE68A" animatedProps={glowProps} />
        <Rect x={70} y={24} width={220} height={16} rx={8} fill="#3B4540" />
        <AnimatedRect x={80} y={31} width={200} height={4} rx={2} fill="#FFF4B8" animatedProps={tubeProps} />

        {/* rak */}
        <Rect x={22} y={60} width={8} height={334} rx={3} fill="#C8D2C3" />
        <Rect x={330} y={60} width={8} height={334} rx={3} fill="#C8D2C3" />
        <Line x1={20} y1={394} x2={340} y2={394} stroke="#C8D2C3" strokeWidth={3} strokeLinecap="round" />

        {/* pipa pasokan dari tandon */}
        <Path d="M304 330 V300 Q304 290 314 290 H316 Q326 290 326 280 V270" stroke="#B9C5B5" strokeWidth={8} fill="none" strokeLinecap="round" />
        <AnimatedPath
          d="M304 330 V300 Q304 290 314 290 H316 Q326 290 326 280 V270"
          stroke={waterColor}
          strokeWidth={3}
          fill="none"
          strokeDasharray="10 8"
          animatedProps={flowProps}
        />

        {/* pipa NFT, dibuat agak transparan supaya akar terlihat */}
        <Rect x={26} y={240} width={308} height={34} rx={17} fill="#FFFFFF" fillOpacity={0.6} stroke="#B9C5B5" strokeWidth={2} />
        <Rect x={36} y={262} width={288} height={7} rx={3.5} fill={waterColor} opacity={0.55} />
        <AnimatedPath d="M324 265 H36" stroke={waterColor} strokeWidth={4} strokeDasharray="10 8" animatedProps={flowProps} />

        {/* akar: selalu ada, makin lebat setiap panen */}
        {Array.from({ length: rootCount }, (_, i) => {
          const dx = (i - (rootCount - 1) / 2) * 5;
          return (
            <Path
              key={`root-${i}`}
              d={`M${PLANT_X + dx * 0.3} 256 Q${PLANT_X + dx} 264 ${PLANT_X + dx * 1.6} ${270 + (i % 2) * 2}`}
              stroke="#E4D6A8"
              strokeWidth={1.6}
              fill="none"
              strokeLinecap="round"
            />
          );
        })}

        {/* netpot */}
        <Netpot x={100} />
        <Netpot x={PLANT_X} />
        <Netpot x={260} />
        {harvestCount >= 1 && <MiniPlant x={100} />}
        {harvestCount >= 2 && <MiniPlant x={260} />}

        {/* tanaman aktif */}
        {layout.cube && <Rect x={PLANT_X - 10} y={PLANT_Y - 16} width={20} height={16} rx={2} fill="#E8DBB4" />}
        {(layout.stem > 0 || layout.cube) && (
          <Line
            x1={PLANT_X}
            y1={layout.cube ? PLANT_Y - 16 : PLANT_Y}
            x2={PLANT_X}
            y2={stemTop}
            stroke={LEAF_COLORS_DARK[Math.max(1, health)]}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        )}
        {layout.leaves.map((leaf, i) => {
          if (!visible.has(i)) return null;
          const { body, vein } = leafPath(leaf.x, leaf.y, leaf.angle, leaf.len);
          const c = Math.max(0, Math.min(5, health));
          // pada kesehatan 4, sebagian ujung daun mulai menguning
          const tone = health === 4 && i % 3 === 0 ? 3 : c;
          return (
            <G key={`leaf-${i}`}>
              <Path d={body} fill={i % 2 ? LEAF_COLORS_DARK[tone] : LEAF_COLORS[tone]} />
              <Path d={vein} stroke="#2F5F30" strokeWidth={0.9} opacity={0.45} />
            </G>
          );
        })}
        {visible.size === 0 && !layout.cube && (
          <Line x1={PLANT_X} y1={PLANT_Y} x2={PLANT_X} y2={PLANT_Y - 10} stroke="#8C7A4E" strokeWidth={3} strokeLinecap="round" />
        )}
        {kind === 'buah' &&
          health >= 2 &&
          Array.from({ length: layout.flowers }, (_, i) => {
            const fx = PLANT_X - 22 + i * 22;
            const fy = PLANT_Y - 58 - (i % 2) * 10;
            return (
              <G key={`flower-${i}`}>
                <Circle cx={fx} cy={fy} r={6} fill="#FFFFFF" stroke="#E6E1D3" />
                <Circle cx={fx} cy={fy} r={2.4} fill="#F2C744" />
              </G>
            );
          })}
        {kind === 'buah' &&
          health >= 1 &&
          Array.from({ length: layout.fruits }, (_, i) => {
            const fx = PLANT_X - 34 + i * (68 / Math.max(1, layout.fruits - 1));
            const fy = PLANT_Y - 20 - (i % 2) * 16;
            return (
              <G key={`fruit-${i}`}>
                <Path d={`M${fx - 6} ${fy - 3} Q${fx} ${fy + 11} ${fx + 6} ${fy - 3} Q${fx} ${fy - 7} ${fx - 6} ${fy - 3} Z`} fill={fruitColor} />
                <Path d={`M${fx - 4} ${fy - 5} L${fx} ${fy - 2} L${fx + 4} ${fy - 5}`} stroke="#3F853E" strokeWidth={1.6} fill="none" />
              </G>
            );
          })}

        {/* daun gugur */}
        {Array.from({ length: fallen }, (_, i) => {
          const { body } = leafPath(40 + i * 15, 390 - (i % 2) * 2, i % 2 ? -8 : 172, 12);
          return <Path key={`fallen-${i}`} d={body} fill="#B8925A" opacity={0.85} />;
        })}

        {/* partikel cahaya */}
        <AnimatedCircle cx={PLANT_X - 14} r={3} fill="#FFF0A0" animatedProps={p1} />
        <AnimatedCircle cx={PLANT_X + 4} r={2.5} fill="#FFF6C4" animatedProps={p2} />
        <AnimatedCircle cx={PLANT_X + 18} r={3} fill="#FFF0A0" animatedProps={p3} />

        {/* tandon */}
        <Rect x={140} y={TANK_TOP - 6} width={180} height={70} rx={10} fill="#FFFFFF" stroke="#9FB09A" strokeWidth={2} />
        <AnimatedRect x={146} width={168} rx={6} fill={waterColor} opacity={0.75} animatedProps={tankProps} />
        <Rect x={292} y={330} width={18} height={22} rx={3} fill="#56625B" />

        {/* botol AB Mix */}
        {Array.from({ length: abMix }, (_, i) => (
          <G key={`ab-${i}`}>
            <Rect x={52 + i * 32} y={346} width={22} height={40} rx={5} fill="#F6F1E6" stroke="#C9B98F" />
            <Rect x={57 + i * 32} y={339} width={12} height={8} rx={2} fill="#7A5BA8" />
            <SvgText x={63 + i * 32} y={370} fontSize={9} fontWeight="700" fill="#7A5BA8" textAnchor="middle">
              AB
            </SvgText>
          </G>
        ))}
      </Svg>
    </View>
  );
}
