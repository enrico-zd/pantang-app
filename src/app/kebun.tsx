import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Garden } from '@/components/Garden';
import { Body, Button, Card, Chip, Heading, Loading, ProgressBar, Row, Screen, Title } from '@/components/ui';
import { colors, dayColorStyle, space } from '@/constants/theme';
import { getActiveCycle, getProfile, getRecentDays, harvest, listAbstinences, listHarvests } from '@/lib/api';
import { editableDatesNow, formatDate, todayLocal, yesterdayLocal } from '@/lib/dates';
import {
  canHarvest,
  growLight,
  isActiveOn,
  MIN_HEALTH_TO_HARVEST,
  plantInfo,
  stageFor,
  unlockedPlants,
  type DayColor,
} from '@/lib/engine';
import { scheduleReminders } from '@/lib/notifications';
import type { Abstinence, DayLog, PlantCycle, Profile } from '@/lib/types';

const HEALTH_MESSAGES = [
  'Daunnya rontok, tapi akarnya masih kuat. Satu hari hijau, dan daun baru muncul.',
  'Tinggal satu atau dua daun, tapi akarnya masih kuat.',
  `Separuh daun gugur. Panen terkunci sampai kesehatan kembali ke ${MIN_HEALTH_TO_HARVEST}.`,
  'Air tandon mulai keruh. Satu hari hijau akan menjernihkannya.',
  'Ujung beberapa daun mulai menguning. Besok siram lagi, ya.',
  'Daunmu segar dan hijau.',
];

function afterCheckinMessage(color: DayColor, health: number, abMixApplied: boolean): string {
  if (color === 'green') return 'Semua terjaga. Air mengalir penuh hari ini.';
  if (color === 'yellow') return 'Sebagian besar terjaga. Tanamanmu tetap segar.';
  if (abMixApplied) return 'AB Mix menyelamatkan daunmu hari ini.';
  return health >= 3 ? 'Daunmu sedikit menguning. Besok siram lagi, ya.' : HEALTH_MESSAGES[health];
}

interface GardenData {
  profile: Profile;
  cycle: PlantCycle | null;
  days: DayLog[];
  abstinences: Abstinence[];
  harvestCount: number;
}

export default function Kebun() {
  const params = useLocalSearchParams<{ siram?: string; color?: DayColor; ab?: string; tanam?: string }>();
  const [data, setData] = useState<GardenData | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);
  const [choosingPlant, setChoosingPlant] = useState(false);
  const [nextPlant, setNextPlant] = useState('selada');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [profile, cycle, days, abstinences, harvests] = await Promise.all([
      getProfile(),
      getActiveCycle(),
      getRecentDays(7),
      listAbstinences(),
      listHarvests(),
    ]);
    setData({ profile, cycle, days, abstinences, harvestCount: harvests.length });
    const checkedInToday = days.some((d) => d.date === todayLocal() && d.checked_in);
    scheduleReminders(profile.reminder_time.slice(0, 5), checkedInToday).catch(() => undefined);
    return profile;
  }, []);

  useFocusEffect(
    useCallback(() => {
      load()
        .then((profile) => {
          if (params.siram && params.color) {
            setBanner(afterCheckinMessage(params.color, profile.health, params.ab === '1'));
            setPlayKey((k) => k + 1);
            router.setParams({ siram: undefined, color: undefined, ab: undefined });
          } else if (params.tanam) {
            setBanner('Benih pertamamu sudah ditanam. Check-in malam ini untuk menyiramnya.');
            setPlayKey((k) => k + 1);
            router.setParams({ tanam: undefined });
          }
        })
        .catch((e: Error) => Alert.alert('Gagal memuat kebun', e.message));
    }, [load, params.siram, params.color, params.ab, params.tanam]),
  );

  if (!data) return <Loading />;

  const { profile, cycle, days, abstinences, harvestCount } = data;
  const today = todayLocal();
  const yesterday = yesterdayLocal();
  const editable = editableDatesNow();
  const todayLog = days.find((d) => d.date === today && d.checked_in) ?? null;
  const yesterdayLog = days.find((d) => d.date === yesterday) ?? null;
  const activeToday = abstinences.filter((a) => isActiveOn(a, today));
  const activeYesterday = abstinences.filter((a) => isActiveOn(a, yesterday));
  const canReportYesterday = editable.includes(yesterday) && !yesterdayLog?.checked_in && activeYesterday.length > 0;

  const plantType = cycle?.plant_type ?? 'selada';
  const growth = cycle?.growth ?? 0;
  const target = cycle?.growth_target ?? plantInfo(plantType).target;
  const { current, next } = stageFor(plantType, growth);
  const harvestReady = canHarvest(growth, target, profile.health);
  const waitingForHealth = growth >= target && !harvestReady;

  const doHarvest = async () => {
    setBusy(true);
    try {
      const res = await harvest(nextPlant);
      setChoosingPlant(false);
      setBanner(`Panen ${plantInfo(res.harvested).label.toLowerCase()} berhasil! Menahan diri berbuah nyata.`);
      await load();
      setPlayKey((k) => k + 1);
    } catch (e) {
      Alert.alert('Belum bisa panen', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ gap: 2 }}>
        <Text style={{ color: colors.muted, fontWeight: '600' }}>{formatDate(today)}</Text>
        <Title>{profile.name ? `Kebun ${profile.name}` : 'Kebunmu'}</Title>
      </View>

      {banner && (
        <Card style={{ backgroundColor: colors.waterSoft, borderColor: colors.water }}>
          <Body>{banner}</Body>
        </Card>
      )}

      <Garden
        plantType={plantType}
        growth={growth}
        health={profile.health}
        energyToday={todayLog?.energy ?? null}
        light={growLight(days)}
        abMix={profile.ab_mix_count}
        harvestCount={harvestCount}
        playKey={playKey}
      />

      <Card>
        <Row>
          <Heading>{plantInfo(plantType).label}</Heading>
          <Text style={{ color: colors.muted }}>· {current.label}</Text>
        </Row>
        <ProgressBar value={growth / target} />
        <Body muted>
          {Math.floor(growth)} dari {target} poin
          {next ? ` · ${next.label} dalam ${Math.ceil(next.at - growth)} poin lagi` : ''}
        </Body>
        {harvestReady && !choosingPlant && <Button title="Panen sekarang" onPress={() => setChoosingPlant(true)} />}
        {choosingPlant && (
          <View style={{ gap: space.sm }}>
            <Body>Setelah panen, tanam apa berikutnya?</Body>
            <Row wrap>
              {unlockedPlants(harvestCount + 1).map((p) => (
                <Chip key={p} label={plantInfo(p).label} selected={nextPlant === p} onPress={() => setNextPlant(p)} />
              ))}
            </Row>
            <Button title="Panen dan tanam" onPress={doHarvest} loading={busy} />
            <Button title="Nanti saja" variant="ghost" onPress={() => setChoosingPlant(false)} />
          </View>
        )}
        {waitingForHealth && <Body muted>Tanamanmu siap, rawat dulu daunnya.</Body>}
      </Card>

      <Card>
        <Row>
          <Heading>Kesehatan daun</Heading>
          <Text style={{ color: colors.muted }}>{profile.health}/5</Text>
        </Row>
        <Body muted>{HEALTH_MESSAGES[profile.health]}</Body>
        <Body muted>
          AB Mix: {profile.ab_mix_count} botol · Total hari hijau: {profile.green_days_total}
        </Body>
      </Card>

      <Card>
        <Heading>Hari ini</Heading>
        {activeToday.length === 0 ? (
          <Body muted>Hari ini tidak ada pantangan aktif. Kebunmu istirahat.</Body>
        ) : todayLog ? (
          <>
            <Row>
              <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: dayColorStyle[todayLog.color].bg }}>
                <Text style={{ color: dayColorStyle[todayLog.color].fg, fontWeight: '700' }}>
                  {dayColorStyle[todayLog.color].label}
                </Text>
              </View>
              <Body muted>{Math.round(todayLog.energy * 100)}% pantangan terjaga</Body>
            </Row>
            {!todayLog.locked_at && (
              <Button title="Ubah check-in" variant="secondary" onPress={() => router.push({ pathname: '/checkin', params: { date: today } })} />
            )}
          </>
        ) : (
          <>
            <Body muted>{activeToday.length} pantangan menunggu laporanmu.</Body>
            <Button title="Check-in hari ini" onPress={() => router.push({ pathname: '/checkin', params: { date: today } })} />
          </>
        )}
        {canReportYesterday && (
          <Button
            title="Laporkan kemarin (sampai 12.00)"
            variant="secondary"
            onPress={() => router.push({ pathname: '/checkin', params: { date: yesterday } })}
          />
        )}
      </Card>

      <Row>
        <View style={{ flex: 1 }}>
          <Button title="Koleksi panen" variant="secondary" onPress={() => router.push('/koleksi')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Pantangan" variant="secondary" onPress={() => router.push('/pantangan')} />
        </View>
      </Row>
    </Screen>
  );
}
