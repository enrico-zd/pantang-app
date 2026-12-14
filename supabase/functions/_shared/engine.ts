// Mesin kebun Pantangan.
// File ini murni TypeScript tanpa import, supaya bisa dipakai bersama oleh
// Edge Functions (Deno) dan aplikasi Expo, serta diuji dengan Vitest.

export type DayColor = 'green' | 'yellow' | 'red';
export type AbstinenceType = 'total' | 'limit';

export interface AbstinenceRule {
  id: string;
  type: AbstinenceType;
  limit_value: number | null;
  active_days: number[]; // 0 = Minggu .. 6 = Sabtu
  starts_on: string; // YYYY-MM-DD
  archived_at: string | null; // ISO timestamp
}

export interface CheckInEntry {
  abstinence_id: string;
  kept?: boolean;
  actual_value?: number | null;
}

export interface DayRecord {
  date: string; // YYYY-MM-DD
  energy: number; // 0..1
  color: DayColor;
  ab_mix_used: boolean;
}

export const MAX_HEALTH = 5;
export const MAX_AB_MIX = 2;
export const GREEN_DAYS_PER_AB_MIX = 7;
export const MIN_HEALTH_TO_HARVEST = 3;
export const EDIT_DEADLINE_HOUR = 12; // check-in kemarin boleh diubah sampai 12.00

// ---------------------------------------------------------------------------
// Tanggal
// ---------------------------------------------------------------------------

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export function dayOfWeek(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Tanggal (YYYY-MM-DD) dan jam lokal di zona waktu tertentu. */
export function localDateParts(now: Date, timeZone: string): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}

/** Tanggal yang masih boleh di-check-in: hari ini, plus kemarin sebelum pukul 12.00. */
export function editableDates(today: string, hour: number): string[] {
  return hour < EDIT_DEADLINE_HOUR ? [today, addDays(today, -1)] : [today];
}

/** Tanggal terakhir yang sudah harus dikunci. */
export function lockCutoff(today: string, hour: number): string {
  return hour >= EDIT_DEADLINE_HOUR ? addDays(today, -1) : addDays(today, -2);
}

// ---------------------------------------------------------------------------
// Energi harian
// ---------------------------------------------------------------------------

export function isActiveOn(rule: AbstinenceRule, date: string): boolean {
  if (rule.starts_on > date) return false;
  if (rule.archived_at && rule.archived_at.slice(0, 10) <= date) return false;
  return rule.active_days.includes(dayOfWeek(date));
}

export function isKept(rule: AbstinenceRule, entry: CheckInEntry | undefined): boolean {
  if (!entry) return false;
  if (rule.type === 'limit' && typeof entry.actual_value === 'number' && rule.limit_value !== null) {
    return entry.actual_value <= rule.limit_value;
  }
  return entry.kept === true;
}

export function colorFor(energy: number): DayColor {
  if (energy >= 0.999) return 'green';
  if (energy >= 0.5) return 'yellow';
  return 'red';
}

/** Menghitung energi satu hari. Null jika hari itu tidak ada pantangan aktif. */
export function computeDay(
  rules: AbstinenceRule[],
  entries: CheckInEntry[],
  date: string,
): { energy: number; color: DayColor; activeIds: string[]; keptIds: string[] } | null {
  const active = rules.filter((r) => isActiveOn(r, date));
  if (active.length === 0) return null;
  const byId = new Map(entries.map((e) => [e.abstinence_id, e]));
  const kept = active.filter((r) => isKept(r, byId.get(r.id)));
  const energy = Math.round((kept.length / active.length) * 10_000) / 10_000;
  return {
    energy,
    color: colorFor(energy),
    activeIds: active.map((r) => r.id),
    keptIds: kept.map((r) => r.id),
  };
}

// ---------------------------------------------------------------------------
// Kesehatan, AB Mix, dan pertumbuhan (dihitung ulang dari seluruh riwayat)
// ---------------------------------------------------------------------------

export interface GardenState {
  health: number;
  abMix: number;
  greenDaysTotal: number;
  totalEnergy: number;
  healthByDate: Record<string, number>;
  abMixHonored: string[]; // tanggal-tanggal di mana AB Mix benar-benar terpakai
}

export function foldDays(days: DayRecord[]): GardenState {
  const sorted = [...days].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  let health = MAX_HEALTH;
  let abMix = 0;
  let greens = 0;
  let totalEnergy = 0;
  const healthByDate: Record<string, number> = {};
  const abMixHonored: string[] = [];

  for (const day of sorted) {
    totalEnergy += day.energy;
    if (day.color === 'green') {
      health = Math.min(MAX_HEALTH, health + 1);
      greens += 1;
      if (greens % GREEN_DAYS_PER_AB_MIX === 0) abMix = Math.min(MAX_AB_MIX, abMix + 1);
    } else if (day.color === 'red') {
      if (day.ab_mix_used && abMix > 0) {
        abMix -= 1;
        abMixHonored.push(day.date);
      } else {
        health = Math.max(0, health - 1);
      }
    }
    healthByDate[day.date] = health;
  }

  return {
    health,
    abMix,
    greenDaysTotal: greens,
    totalEnergy: Math.round(totalEnergy * 10_000) / 10_000,
    healthByDate,
    abMixHonored,
  };
}

// ---------------------------------------------------------------------------
// Tanaman
// ---------------------------------------------------------------------------

export type PlantKind = 'daun' | 'buah';

export interface PlantInfo {
  label: string;
  target: number;
  kind: PlantKind;
  harvestsToUnlock: number;
}

export const PLANTS: Record<string, PlantInfo> = {
  selada: { label: 'Selada', target: 30, kind: 'daun', harvestsToUnlock: 0 },
  pakcoy: { label: 'Pakcoy', target: 30, kind: 'daun', harvestsToUnlock: 0 },
  stroberi: { label: 'Stroberi', target: 66, kind: 'buah', harvestsToUnlock: 1 },
};

export interface StageInfo {
  index: number;
  key: string;
  label: string;
  at: number;
}

export const STAGES: Record<PlantKind, Omit<StageInfo, 'index'>[]> = {
  daun: [
    { key: 'semai', label: 'Semai di rockwool', at: 0 },
    { key: 'tunas', label: 'Tunas', at: 3 },
    { key: 'pindah', label: 'Pindah ke netpot', at: 7 },
    { key: 'lebat', label: 'Daun lebat', at: 14 },
    { key: 'panen', label: 'Siap panen', at: 30 },
  ],
  buah: [
    { key: 'semai', label: 'Semai di rockwool', at: 0 },
    { key: 'tunas', label: 'Tunas', at: 3 },
    { key: 'pindah', label: 'Pindah ke netpot', at: 7 },
    { key: 'besar', label: 'Tanaman besar', at: 14 },
    { key: 'bunga', label: 'Berbunga', at: 30 },
    { key: 'buah', label: 'Berbuah', at: 45 },
    { key: 'panen', label: 'Siap panen', at: 66 },
  ],
};

export function plantInfo(plantType: string): PlantInfo {
  return PLANTS[plantType] ?? PLANTS.selada;
}

export function stageFor(plantType: string, growth: number): { current: StageInfo; next: StageInfo | null } {
  const stages = STAGES[plantInfo(plantType).kind];
  let index = 0;
  stages.forEach((s, i) => {
    if (growth >= s.at) index = i;
  });
  const current = { ...stages[index], index };
  const nextRaw = stages[index + 1];
  return { current, next: nextRaw ? { ...nextRaw, index: index + 1 } : null };
}

export function canHarvest(growth: number, target: number, health: number): boolean {
  return growth >= target && health >= MIN_HEALTH_TO_HARVEST;
}

export function unlockedPlants(harvestCount: number): string[] {
  return Object.entries(PLANTS)
    .filter(([, p]) => harvestCount >= p.harvestsToUnlock)
    .map(([key]) => key);
}

/** Kecerahan grow light: rata-rata energi 7 hari terakhir (0..1). */
export function growLight(lastDays: { energy: number }[]): number {
  if (lastDays.length === 0) return 0.6;
  const sum = lastDays.reduce((acc, d) => acc + d.energy, 0);
  return Math.round((sum / lastDays.length) * 100) / 100;
}
