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
import Svg, { Circle, G, Line, Path, Polygon, Rect, Image as SvgImage, Text as SvgText } from 'react-native-svg';

import { colors } from '@/constants/theme';
import { plantInfo, stageFor, type PlantKind } from '@/lib/engine';

import { PLANT_IMAGE_SIZES, PLANT_IMAGES, type PlantTone } from './plantImages';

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

const LEAF_FALLEN = '#B8925A';

function rotate(along: number, side: number, angleDeg: number): [number, number] {
  const a = (angleDeg * Math.PI) / 180;
  return [along * Math.cos(a) - side * Math.sin(a), along * Math.sin(a) + side * Math.cos(a)];
}

/** Path daun absolut, dipakai untuk daun yang gugur di lantai rak. */
function leafPath(x: number, y: number, angleDeg: number, len: number): string {
  const p = (along: number, side: number) => {
    const [dx, dy] = rotate(along, side, angleDeg);
    return `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`;
  };
  const w = len * 0.42;
  return `M${p(0, 0)} C${p(len * 0.25, -w)} ${p(len * 0.75, -w)} ${p(len, 0)} C${p(len * 0.75, w)} ${p(len * 0.25, w)} ${p(0, 0)} Z`;
}

// Tahap mesin kebun -> nomor gambar (1 bibit .. 5 siap panen).
const IMAGE_FOR_STAGE: Record<PlantKind, Record<string, number>> = {
  daun: { semai: 1, tunas: 2, pindah: 3, lebat: 4, panen: 5 },
  buah: { semai: 1, tunas: 1, pindah: 2, besar: 2, bunga: 3, buah: 4, panen: 5 },
};
// Tinggi tanaman di layar (unit viewBox) untuk gambar 1..5.
const IMAGE_HEIGHT = [42, 60, 80, 100, 118];
const MAX_PLANT_WIDTH = 190;
const FALLEN_BY_HEALTH = [6, 4, 3, 2, 1, 0];

function toneFor(health: number): PlantTone | null {
  if (health >= 4) return 'sehat';
  if (health >= 2) return 'kuning';
  if (health === 1) return 'layu';
  return null; // kesehatan 0: daun gugur semua, hanya akar
}

function plantBox(key: string, targetH: number, cx: number, baseY: number) {
  const [aw, ah] = PLANT_IMAGE_SIZES[key] ?? [1, 1];
  let h = targetH;
  let w = (h * aw) / ah;
  if (w > MAX_PLANT_WIDTH) {
    w = MAX_PLANT_WIDTH;
    h = (w * ah) / aw;
  }
  return { x: cx - w / 2, y: baseY - h, width: w, height: h };
}

function Netpot({ x }: { x: number }) {
  return <Path d={`M${x - 16} 236 H${x + 16} L${x + 11} 260 H${x - 11} Z`} fill="#2F3A33" opacity={0.88} />;
}

/** Tanaman dewasa di netpot samping, penanda panen sebelumnya. */
function MiniPlant({ x }: { x: number }) {
  const box = plantBox('selada-4', 40, x, PLANT_Y + 8);
  return <SvgImage {...box} href={PLANT_IMAGES['selada-4'].sehat} />;
}

export function Garden({ plantType, growth, health, energyToday, light, abMix, harvestCount, playKey = 0 }: GardenProps) {
  const kind = plantInfo(plantType).kind;
  const stage = stageFor(plantType, growth).current;
  const imageIndex = IMAGE_FOR_STAGE[kind][stage.key] ?? 1;
  const imageKey = `${PLANT_IMAGES[`${plantType}-1`] ? plantType : 'selada'}-${imageIndex}`;
  const tone = toneFor(Math.max(0, Math.min(5, health)));
  const plant = plantBox(imageKey, IMAGE_HEIGHT[imageIndex - 1], PLANT_X, PLANT_Y + 10);
  const fallen = FALLEN_BY_HEALTH[Math.max(0, Math.min(5, health))];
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

        {/* tanaman aktif (digambar sebelum netpot supaya pangkalnya tertutup pot) */}
        {tone ? (
          <SvgImage {...plant} href={PLANT_IMAGES[imageKey][tone]} />
        ) : (
          <Line x1={PLANT_X} y1={PLANT_Y + 4} x2={PLANT_X} y2={PLANT_Y - 10} stroke="#8C7A4E" strokeWidth={3} strokeLinecap="round" />
        )}
        {harvestCount >= 1 && <MiniPlant x={100} />}
        {harvestCount >= 2 && <MiniPlant x={260} />}

        {/* netpot */}
        <Netpot x={100} />
        <Netpot x={PLANT_X} />
        <Netpot x={260} />

        {/* daun gugur */}
        {Array.from({ length: fallen }, (_, i) => {
          const d = leafPath(40 + i * 15, 390 - (i % 2) * 2, i % 2 ? -8 : 172, 12);
          return <Path key={`fallen-${i}`} d={d} fill={LEAF_FALLEN} opacity={0.85} />;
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
